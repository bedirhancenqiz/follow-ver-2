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
import { disconnectUser } from "@/server/realtime";
import { sendMail } from "@/lib/mail";
import { accountCreatedMail, invitationMail, passwordResetMail } from "@/lib/mail/templates";
import { generateToken } from "@/lib/password";
import {
  createUserSchema,
  inviteUserSchema,
  resetPasswordSchema,
  roleSchema,
} from "@/lib/validation/users";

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
  });
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { email, role } = parsed.data;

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
      data: { token, role, expiresAt, invitedById: admin.id },
    });
  } else {
    await prisma.invitation.create({
      data: { email, role, token, expiresAt, invitedById: admin.id },
    });
  }

  const mail = await sendMail(
    invitationMail({ to: email, inviterName: admin.name, token, expiresAt }),
  );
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
  await requireAdmin();
  const parsed = createUserSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    role: formData.get("role"),
    password: formData.get("password"),
    sendMail: formData.get("sendMail") === "on",
  });
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { name, email, role, password, sendMail: notify } = parsed.data;

  if (await prisma.user.findUnique({ where: { email } })) {
    return { error: "Bu e-posta ile kayıtlı bir kullanıcı zaten var." };
  }

  await prisma.user.create({ data: { name, email, role, passwordHash: await hash(password, 12) } });
  await prisma.invitation.updateMany({
    where: { email, status: "PENDING" },
    data: { status: "ACCEPTED", acceptedAt: new Date() },
  });

  let message = `${name} oluşturuldu.`;
  if (notify) {
    const mail = await sendMail(accountCreatedMail({ to: email, name, tempPassword: password }));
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
    where: { role: "ADMIN", isActive: true, NOT: { id: userId } },
  });
  if (others === 0) throw new Error("Sistemde en az bir aktif yönetici kalmalı.");
}

export async function setUserRoleAction(userId: string, roleRaw: string): Promise<void> {
  const admin = await requireAdmin();
  const role = roleSchema.parse(roleRaw);
  if (userId === admin.id) throw new Error("Kendi rolünüzü değiştiremezsiniz.");
  if (role === "MEMBER") await assertNotLastActiveAdmin(userId);
  await prisma.user.update({ where: { id: userId }, data: { role } });
  revalidatePath(USERS_PATH);
}

export async function setUserActiveAction(userId: string, isActive: boolean): Promise<void> {
  const admin = await requireAdmin();
  if (userId === admin.id) throw new Error("Kendi hesabınızı pasife alamazsınız.");
  if (!isActive) await assertNotLastActiveAdmin(userId);
  await prisma.user.update({ where: { id: userId }, data: { isActive } });
  // HTTP oturumu bir sonraki istekte duser (dal.ts); acik soket ise hemen kapatilir.
  if (!isActive) disconnectUser(userId);
  revalidatePath(USERS_PATH);
}

export async function resetPasswordAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();
  const parsed = resetPasswordSchema.safeParse({
    userId: formData.get("userId"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const user = await prisma.user.findUnique({ where: { id: parsed.data.userId } });
  if (!user) return { error: "Kullanıcı bulunamadı." };

  await prisma.user.update({
    where: { id: user.id },
    // sessionVersion artar: kullanicinin eski sifreyle acilmis tum oturumlari duser.
    data: { passwordHash: await hash(parsed.data.password, 12), sessionVersion: { increment: 1 } },
  });
  disconnectUser(user.id);
  const notify = formData.get("sendMail") === "on";
  let message = `${user.name} için şifre güncellendi.`;
  if (notify) {
    const mail = await sendMail(
      passwordResetMail({ to: user.email, name: user.name, tempPassword: parsed.data.password }),
    );
    message += mail.sent ? " E-posta gönderildi." : ` E-posta gönderilemedi (${mail.reason}).`;
  }
  revalidatePath(USERS_PATH);
  return { ok: true, message };
}
