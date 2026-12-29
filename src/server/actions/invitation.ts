"use server";

import { hash } from "bcryptjs";
import { AuthError } from "next-auth";
import { prisma } from "@/lib/prisma";
import {
  TOKEN_ATTEMPT_RULE,
  actionClientIp,
  checkRateLimit,
  logRateLimited,
  tooManyAttemptsMessage,
} from "@/server/rate-limit";
import { signIn } from "@/lib/auth";
import { acceptInvitationSchema } from "@/lib/validation/users";
import { passwordPolicyError } from "@/lib/password-policy";
import { syncUserTeams } from "@/server/teams";

export type AcceptState = { error?: string };

const INVITATION_CONSUMED = "invitation-consumed";

export async function getPendingInvitation(token: string) {
  if (!token || token.length < 10) return null;
  const inv = await prisma.invitation.findUnique({ where: { token } });
  if (!inv || inv.status !== "PENDING") return null;
  if (inv.expiresAt < new Date()) {
    await prisma.invitation.update({ where: { id: inv.id }, data: { status: "EXPIRED" } });
    return null;
  }
  return {
    id: inv.id,
    email: inv.email,
    role: inv.role,
    teamIds: inv.teamIds,
    expiresAt: inv.expiresAt,
  };
}

export async function acceptInvitationAction(
  _prev: AcceptState,
  formData: FormData,
): Promise<AcceptState> {
  const parsed = acceptInvitationSchema.safeParse({
    token: formData.get("token"),
    name: formData.get("name"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Geçersiz bilgiler." };
  const { token, name, password } = parsed.data;

  // Token tahminini yavaslatir: gecerli davet bulunamasa da sayac islenir.
  const ip = await actionClientIp();
  const limitKey = `invite-accept:ip:${ip}`;
  const limit = checkRateLimit(limitKey, TOKEN_ATTEMPT_RULE);
  if (!limit.ok) {
    logRateLimited("invite-accept", limitKey);
    return { error: tooManyAttemptsMessage(limit.retryAfterSeconds) };
  }

  const inv = await getPendingInvitation(token);
  if (!inv)
    return { error: "Davet geçersiz veya süresi dolmuş. Yöneticinizden yeni davet isteyin." };

  if (await prisma.user.findUnique({ where: { email: inv.email } })) {
    return { error: "Bu e-posta ile bir hesap zaten var. Giriş yapmayı deneyin." };
  }
  const policy = passwordPolicyError(password, { name, email: inv.email });
  if (policy) return { error: policy };

  const passwordHash = await hash(password, 12);
  try {
    // Davet tek kullanimliktir: yalnizca PENDING durumdayken tuketilebilir, boylece ayni
    // baglantiyla ikinci bir hesap acilamaz. Yeni kullanici hicbir projeye uye yapilmaz;
    // yoneticinin davette sectigi birimlere eklenir (o arada silinen birim atlanir).
    await prisma.$transaction(async (tx) => {
      const consumed = await tx.invitation.updateMany({
        where: { id: inv.id, status: "PENDING" },
        data: { status: "ACCEPTED", acceptedAt: new Date() },
      });
      if (consumed.count === 0) throw new Error(INVITATION_CONSUMED);
      const user = await tx.user.create({
        data: { email: inv.email, name, passwordHash, role: inv.role },
      });
      await syncUserTeams(user.id, inv.teamIds, tx);
    });
  } catch (err) {
    if (err instanceof Error && err.message === INVITATION_CONSUMED) {
      return { error: "Bu davet az önce kullanıldı. Giriş yapmayı deneyin." };
    }
    throw err;
  }

  try {
    await signIn("credentials", { email: inv.email, password, redirectTo: "/setup-2fa" });
    return {};
  } catch (err) {
    if (err instanceof AuthError)
      return { error: "Hesap oluşturuldu ancak otomatik giriş başarısız. Lütfen giriş yapın." };
    throw err; // redirect
  }
}
