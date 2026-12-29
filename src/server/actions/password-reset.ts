"use server";

import { compare, hash, hashSync } from "bcryptjs";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import {
  PASSWORD_RESET_RULE,
  TOKEN_ATTEMPT_RULE,
  actionClientIp,
  checkRateLimit,
  logRateLimited,
  tooManyAttemptsMessage,
} from "@/server/rate-limit";
import { sendMail } from "@/lib/mail";
import { disconnectUser } from "@/server/realtime";
import { passwordResetLinkMail } from "@/lib/mail/templates";
import { generateToken, hashToken } from "@/lib/password";
import { forgotPasswordSchema, resetWithTokenSchema } from "@/lib/validation/users";
import { passwordPolicyError } from "@/lib/password-policy";

const DUMMY_HASH = hashSync("follow-dummy-password-not-used", 12);

export type ResetState = { ok?: boolean; message?: string; error?: string };

const RESET_TTL_MS = 60 * 60 * 1000; // 1 saat

// Hesabin var olup olmadigini sizdirmamak icin her durumda ayni yanit doner.
const GENERIC_MESSAGE =
  "E-posta adresi kayıtlıysa şifre sıfırlama bağlantısı gönderildi. Gelen kutunuzu kontrol edin.";

export async function requestPasswordResetAction(
  _prev: ResetState,
  formData: FormData,
): Promise<ResetState> {
  const parsed = forgotPasswordSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Geçersiz e-posta." };
  }

  // Hiz siniri: ayni adrese tekrar tekrar sifirlama postasi gonderilmesini engeller.
  // Sinir asildiginda da GENERIC_MESSAGE donmez; aksi halde sinirin varligi bile
  // hesabin kayitli oldugunu sizdirirdi.
  const ip = await actionClientIp();
  for (const key of [`reset:email:${parsed.data.email}`, `reset:ip:${ip}`]) {
    const limit = checkRateLimit(key, PASSWORD_RESET_RULE);
    if (!limit.ok) {
      logRateLimited("password-reset", key);
      return { error: tooManyAttemptsMessage(limit.retryAfterSeconds) };
    }
  }

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (!user || !user.isActive) {
    await compare("follow-dummy-password-not-used", DUMMY_HASH);
    return { ok: true, message: GENERIC_MESSAGE };
  }

  const token = generateToken();
  const expiresAt = new Date(Date.now() + RESET_TTL_MS);
  await prisma.$transaction([
    // Ayni anda tek gecerli baglanti: onceki kullanilmamis token'lar gecersiz olur.
    prisma.passwordResetToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: new Date() },
    }),
    prisma.passwordResetToken.create({
      data: { userId: user.id, tokenHash: hashToken(token), expiresAt },
    }),
  ]);

  // SMTP yoksa baglanti sunucu loguna yazilir; kullaniciya gosterilmez (baskasinin
  // hesabini ele gecirmeye acik olurdu), yonetici /admin/users uzerinden sifre atayabilir.
  await sendMail(passwordResetLinkMail({ to: user.email, name: user.name, token, expiresAt }));
  return { ok: true, message: GENERIC_MESSAGE };
}

/** Baglantinin gecerliligini dogrular; gecerliyse hedef hesabin e-postasini dondurur. */
export async function getValidResetToken(token: string): Promise<{ email: string } | null> {
  if (!token || token.length < 10) return null;
  const row = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { select: { email: true, isActive: true } } },
  });
  if (!row || row.usedAt || row.expiresAt < new Date() || !row.user.isActive) return null;
  return { email: row.user.email };
}

export async function resetPasswordWithTokenAction(
  _prev: ResetState,
  formData: FormData,
): Promise<ResetState> {
  const parsed = resetWithTokenSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Geçersiz bilgiler." };
  }

  // Token tahminini yavaslatir (token 32 bayt rastgele, yine de sayac tutulur).
  const ip = await actionClientIp();
  const limitKey = `reset-token:ip:${ip}`;
  const limit = checkRateLimit(limitKey, TOKEN_ATTEMPT_RULE);
  if (!limit.ok) {
    logRateLimited("reset-token", limitKey);
    return { error: tooManyAttemptsMessage(limit.retryAfterSeconds) };
  }

  const row = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(parsed.data.token) },
    include: { user: { select: { id: true, isActive: true, name: true, email: true } } },
  });
  if (!row || row.usedAt || row.expiresAt < new Date() || !row.user.isActive) {
    return { error: "Bağlantı geçersiz, kullanılmış veya süresi dolmuş. Yeniden talep edin." };
  }
  const policy = passwordPolicyError(parsed.data.password, {
    name: row.user.name,
    email: row.user.email,
  });
  if (policy) return { error: policy };

  // Tek kullanimlik: token'i once kapat, ayni anda gelen ikinci istek is yapamaz.
  const claimed = await prisma.passwordResetToken.updateMany({
    where: { id: row.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  if (claimed.count === 0) {
    return { error: "Bu bağlantı zaten kullanılmış. Yeniden talep edin." };
  }

  await prisma.user.update({
    where: { id: row.userId },
    // sessionVersion artar: hesap ele gecirildiyse saldirganin acik oturumu da duser.
    data: { passwordHash: await hash(parsed.data.password, 12), sessionVersion: { increment: 1 } },
  });
  disconnectUser(row.userId);
  await prisma.passwordResetToken.updateMany({
    where: { userId: row.userId, usedAt: null },
    data: { usedAt: new Date() },
  });

  redirect("/login?ok=reset");
}
