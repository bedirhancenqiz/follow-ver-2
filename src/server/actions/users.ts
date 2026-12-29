"use server";

import { hash } from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import {
  INVITE_RULE,
  checkRateLimit,
  logRateLimited,
  tooManyAttemptsMessage,
} from "@/server/rate-limit";
import { requireAdmin } from "@/lib/dal";
import { deleteAvatar } from "@/lib/uploads";
import { disconnectUser } from "@/server/realtime";
import { sendMail } from "@/lib/mail";
import { accountCreatedMail, invitationMail, passwordResetMail } from "@/lib/mail/templates";
import { generateToken } from "@/lib/password";
import {
  createUserSchema,
  inviteUserSchema,
  resetPasswordSchema,
  roleSchema,
  userTeamsSchema,
} from "@/lib/validation/users";
import { existingTeamIds, syncUserTeams } from "@/server/teams";
import { passwordPolicyError } from "@/lib/password-policy";
import { isSuperAdminRole } from "@/lib/roles";
import { logActivity } from "@/server/activity";
import type { CurrentUser } from "@/lib/dal";
import type { Role } from "@/generated/prisma/client";

function assertCanAssignRole(actor: CurrentUser, role: Role) {
  if (role === "SUPER_ADMIN" && !isSuperAdminRole(actor.role)) {
    throw new Error("Süper yönetici rolünü yalnızca süper yönetici verebilir.");
  }
}

async function assertCanManageTarget(actor: CurrentUser, userId: string) {
  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, deletedAt: true },
  });
  if (!target || target.deletedAt) throw new Error("Kullanıcı bulunamadı.");
  if (target.role === "SUPER_ADMIN" && !isSuperAdminRole(actor.role)) {
    throw new Error("Süper yönetici hesabını yalnızca süper yönetici değiştirebilir.");
  }
  return target;
}

export type ActionState = { ok?: boolean; error?: string; message?: string };

const INVITE_TTL_MS = 72 * 60 * 60 * 1000; // 72 saat
const USERS_PATH = "/admin/users";

function firstIssue(err: { issues: { message: string }[] }) {
  return err.issues[0]?.message ?? "Geçersiz bilgiler.";
}

// ---------- Davet ----------

export async function inviteUserAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const admin = await requireAdmin();
  const parsed = inviteUserSchema.safeParse({
    email: formData.get("email"),
    role: formData.get("role"),
    teamIds: formData.getAll("teamIds").map(String),
  });
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { email, role } = parsed.data;
  assertCanAssignRole(admin, role);
  // Davetli kayit olunca bu birimlere eklenir (invitation.ts); silinmis birim ayiklanir.
  const teamIds = await existingTeamIds(parsed.data.teamIds);

  // E-posta bombardimani olmasin diye yonetici basina saatlik sinir.
  const limit = checkRateLimit(`invite:${admin.id}`, INVITE_RULE);
  if (!limit.ok) {
    logRateLimited("invite", admin.id);
    return { error: tooManyAttemptsMessage(limit.retryAfterSeconds) };
  }

  if (await prisma.user.findUnique({ where: { email } })) {
    return { error: "Bu e-posta ile kayıtlı bir kullanıcı zaten var." };
  }

  const token = generateToken();
  const expiresAt = new Date(Date.now() + INVITE_TTL_MS);

  // Ayni e-posta icin bekleyen davet varsa yenilenir.
  const pending = await prisma.invitation.findFirst({ where: { email, status: "PENDING" } });
  if (pending) {
    await prisma.invitation.update({
      where: { id: pending.id },
      data: { token, role, teamIds, expiresAt, invitedById: admin.id },
    });
  } else {
    await prisma.invitation.create({
      data: { email, role, teamIds, token, expiresAt, invitedById: admin.id },
    });
  }

  const mail = await sendMail(
    invitationMail({ to: email, inviterName: admin.name, token, expiresAt }),
  );
  await logActivity({
    actorId: admin.id,
    action: "INVITATION_SENT",
    meta: { subject: email },
  });
  revalidatePath(USERS_PATH);
  return {
    ok: true,
    message: mail.sent
      ? `Davet e-postası ${email} adresine gönderildi.`
      : `Davet oluşturuldu ancak e-posta gönderilemedi (${mail.reason}). Bağlantıyı listeden kopyalayıp iletebilirsiniz.`,
  };
}

export async function resendInvitationAction(invitationId: string): Promise<void> {
  const admin = await requireAdmin();
  const inv = await prisma.invitation.findUnique({ where: { id: invitationId } });
  if (!inv || inv.status !== "PENDING") return;
  const token = generateToken();
  const expiresAt = new Date(Date.now() + INVITE_TTL_MS);
  await prisma.invitation.update({
    where: { id: inv.id },
    data: { token, expiresAt, invitedById: admin.id },
  });
  await sendMail(invitationMail({ to: inv.email, inviterName: admin.name, token, expiresAt }));
  revalidatePath(USERS_PATH);
}

export async function cancelInvitationAction(invitationId: string): Promise<void> {
  await requireAdmin();
  await prisma.invitation.updateMany({
    where: { id: invitationId, status: "PENDING" },
    data: { status: "EXPIRED" },
  });
  revalidatePath(USERS_PATH);
}

// ---------- Dogrudan kullanici olusturma ----------

export async function createUserAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const admin = await requireAdmin();
  const parsed = createUserSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    role: formData.get("role"),
    password: formData.get("password"),
    sendMail: formData.get("sendMail") === "on",
    teamIds: formData.getAll("teamIds").map(String),
  });
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { name, email, role, password, sendMail: notify, teamIds } = parsed.data;
  assertCanAssignRole(admin, role);
  const policy = passwordPolicyError(password, { name, email });
  if (policy) return { error: policy };

  if (await prisma.user.findUnique({ where: { email } })) {
    return { error: "Bu e-posta ile kayıtlı bir kullanıcı zaten var." };
  }

  const passwordHash = await hash(password, 12);
  await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { name, email, role, passwordHash, mustChangePassword: true },
    });
    await syncUserTeams(user.id, teamIds, tx);
  });
  await prisma.invitation.updateMany({
    where: { email, status: "PENDING" },
    data: { status: "ACCEPTED", acceptedAt: new Date() },
  });

  await logActivity({
    actorId: admin.id,
    action: "USER_CREATED",
    meta: { subject: email, to: role },
  });
  let message = `${name} oluşturuldu. İlk girişte şifre değiştirmesi istenecek.`;
  if (notify) {
    const mail = await sendMail(accountCreatedMail({ to: email, name }));
    message += mail.sent
      ? " Giriş bilgileri e-posta ile gönderildi."
      : ` E-posta gönderilemedi (${mail.reason}); şifreyi kendiniz iletin.`;
  }
  revalidatePath(USERS_PATH);
  return { ok: true, message };
}

// ---------- Kullanici yonetimi ----------

async function assertNotLastActiveAdmin(userId: string) {
  const others = await prisma.user.count({
    where: { role: { in: ["ADMIN", "SUPER_ADMIN"] }, isActive: true, NOT: { id: userId } },
  });
  if (others === 0) throw new Error("Sistemde en az bir aktif yönetici kalmalı.");
}

/** Silinmis hesap yeniden aktiflestirilemez, rolu veya sifresi degistirilemez. */
async function assertNotDeleted(userId: string) {
  const row = await prisma.user.findUnique({ where: { id: userId }, select: { deletedAt: true } });
  if (!row || row.deletedAt) throw new Error("Kullanıcı bulunamadı.");
}

export async function setUserRoleAction(userId: string, roleRaw: string): Promise<void> {
  const admin = await requireAdmin();
  const role = roleSchema.parse(roleRaw);
  if (userId === admin.id) throw new Error("Kendi rolünüzü değiştiremezsiniz.");
  await assertNotDeleted(userId);
  await assertCanManageTarget(admin, userId);
  assertCanAssignRole(admin, role);
  if (role === "MEMBER") await assertNotLastActiveAdmin(userId);
  await prisma.user.update({ where: { id: userId }, data: { role } });
  await logActivity({
    actorId: admin.id,
    action: "USER_ROLE_CHANGED",
    meta: { subject: userId, to: role },
  });
  revalidatePath(USERS_PATH);
}

export async function setUserActiveAction(userId: string, isActive: boolean): Promise<void> {
  const admin = await requireAdmin();
  if (userId === admin.id) throw new Error("Kendi hesabınızı pasife alamazsınız.");
  await assertNotDeleted(userId);
  await assertCanManageTarget(admin, userId);
  if (!isActive) await assertNotLastActiveAdmin(userId);
  await prisma.user.update({ where: { id: userId }, data: { isActive } });
  await logActivity({
    actorId: admin.id,
    action: isActive ? "USER_ACTIVATED" : "USER_DEACTIVATED",
    meta: { subject: userId },
  });
  // HTTP oturumu bir sonraki istekte duser (dal.ts); acik soket ise hemen kapatilir.
  if (!isActive) disconnectUser(userId);
  revalidatePath(USERS_PATH);
}

/**
 * Kullanicinin birimlerini verilen listeyle esitler. Birim uyeligi yalnizca buradan (ve
 * kullanici olusturma/davet akisindan) yonetilir; "Birimler" ekrani uyelik degistirmez.
 */
export async function setUserTeamsAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const admin = await requireAdmin();
  const parsed = userTeamsSchema.safeParse({
    userId: formData.get("userId"),
    teamIds: formData.getAll("teamIds").map(String),
  });
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const user = await prisma.user.findUnique({
    where: { id: parsed.data.userId },
    select: { id: true, name: true, deletedAt: true },
  });
  if (!user || user.deletedAt) return { error: "Kullanıcı bulunamadı." };
  try {
    await assertCanManageTarget(admin, user.id);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Bu hesap değiştirilemez." };
  }

  await prisma.$transaction((tx) => syncUserTeams(user.id, parsed.data.teamIds, tx));
  revalidatePath(USERS_PATH);
  revalidatePath("/admin/teams");
  return { ok: true, message: `${user.name} için birimler güncellendi.` };
}

export async function resetPasswordAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const admin = await requireAdmin();
  const parsed = resetPasswordSchema.safeParse({
    userId: formData.get("userId"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const user = await prisma.user.findUnique({ where: { id: parsed.data.userId } });
  if (!user || user.deletedAt) return { error: "Kullanıcı bulunamadı." };
  try {
    await assertCanManageTarget(admin, user.id);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Bu hesap değiştirilemez." };
  }
  const policy = passwordPolicyError(parsed.data.password, { name: user.name, email: user.email });
  if (policy) return { error: policy };

  await prisma.user.update({
    where: { id: user.id },
    // sessionVersion artar: kullanicinin eski sifreyle acilmis tum oturumlari duser.
    data: {
      passwordHash: await hash(parsed.data.password, 12),
      sessionVersion: { increment: 1 },
      mustChangePassword: true,
    },
  });
  disconnectUser(user.id);
  await logActivity({
    actorId: admin.id,
    action: "USER_PASSWORD_RESET",
    meta: { subject: user.email },
  });
  const notify = formData.get("sendMail") === "on";
  let message = `${user.name} için şifre güncellendi. İlk girişte değiştirmesi istenecek.`;
  if (notify) {
    const mail = await sendMail(passwordResetMail({ to: user.email, name: user.name }));
    message += mail.sent ? " E-posta gönderildi." : ` E-posta gönderilemedi (${mail.reason}).`;
  }
  revalidatePath(USERS_PATH);
  return { ok: true, message };
}

export async function resetUserTotpAction(userId: string): Promise<void> {
  const admin = await requireAdmin();
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, deletedAt: true, totpEnabled: true },
  });
  if (!user || user.deletedAt) throw new Error("Kullanıcı bulunamadı.");
  await assertCanManageTarget(admin, user.id);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      totpEnabled: false,
      totpSecret: null,
      sessionVersion: { increment: 1 },
    },
  });
  disconnectUser(user.id);
  await logActivity({
    actorId: admin.id,
    action: "USER_TOTP_RESET",
    meta: { subject: user.email },
  });
  revalidatePath(USERS_PATH);
}

/**
 * Kullaniciyi siler. Yorumlari, mesajlari, olusturdugu gorevler ve gecmis kayitlari ona bagli
 * oldugu icin satir silinmez; hesap kalici olarak kapatilir: e-posta bosaltilir (ayni adres
 * yeniden davet edilebilir), sifre gecersizlesir, tum uyelikleri ve bildirimleri silinir,
 * uzerindeki gorevler "Atanmamis" olur. Adi eski kayitlarda gorunmeye devam eder.
 * Tek sahibi oldugu projeler sahipsiz kalmasin diye silen yoneticiye devredilir.
 */
export async function deleteUserAction(userId: string): Promise<void> {
  const admin = await requireAdmin();
  if (userId === admin.id) throw new Error("Kendi hesabınızı silemezsiniz.");

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true, isActive: true, avatarPath: true, deletedAt: true },
  });
  if (!target || target.deletedAt) throw new Error("Kullanıcı bulunamadı.");
  await assertCanManageTarget(admin, userId);
  if ((target.role === "ADMIN" || target.role === "SUPER_ADMIN") && target.isActive)
    await assertNotLastActiveAdmin(userId);

  await prisma.$transaction(async (tx) => {
    // Baska sahibi olmayan projeler yoneticiye gecer; aksi halde kimse yonetemezdi.
    const owned = await tx.projectMember.findMany({
      where: {
        userId,
        role: "OWNER",
        project: { members: { none: { role: "OWNER", userId: { not: userId } } } },
      },
      select: { projectId: true },
    });
    for (const { projectId } of owned) {
      await tx.projectMember.upsert({
        where: { projectId_userId: { projectId, userId: admin.id } },
        create: { projectId, userId: admin.id, role: "OWNER" },
        update: { role: "OWNER" },
      });
    }

    await tx.projectMember.deleteMany({ where: { userId } });
    await tx.teamMember.deleteMany({ where: { userId } });
    await tx.channelMember.deleteMany({ where: { userId } });
    await tx.notification.deleteMany({ where: { userId } });
    await tx.notificationPreference.deleteMany({ where: { userId } });
    await tx.pendingDigestItem.deleteMany({ where: { userId } });
    await tx.passwordResetToken.deleteMany({ where: { userId } });
    await tx.task.updateMany({ where: { assigneeId: userId }, data: { assigneeId: null } });

    await tx.user.update({
      where: { id: userId },
      data: {
        // Benzersiz ama kullanilamaz adres: gercek e-posta yeni bir hesap icin serbest kalir.
        email: `silindi-${userId}@silindi.invalid`,
        // bcrypt ozeti olmadigi icin hicbir sifreyle eslesmez.
        passwordHash: "!",
        role: "MEMBER",
        isActive: false,
        avatarPath: null,
        deletedAt: new Date(),
        sessionVersion: { increment: 1 },
      },
    });
  });

  await deleteAvatar(target.avatarPath);
  await logActivity({
    actorId: admin.id,
    action: "USER_DELETED",
    meta: { subject: userId },
  });
  // HTTP oturumu bir sonraki istekte duser (dal.ts); acik soket hemen kapatilir.
  disconnectUser(userId);
  revalidatePath("/", "layout");
}
