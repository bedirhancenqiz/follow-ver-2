"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireTotpEnrollment } from "@/lib/dal";
import { signOut } from "@/lib/auth";
import { openSecret, sealSecret } from "@/lib/secret-box";
import { generateTotpSecret, totpUri, verifyTotp } from "@/lib/totp";
import {
  TOTP_RULE,
  checkRateLimit,
  logRateLimited,
  tooManyAttemptsMessage,
} from "@/server/rate-limit";
import { disconnectUser } from "@/server/realtime";

export type TotpState = {
  ok?: boolean;
  error?: string;
  message?: string;
};

export type TotpEnrollment = {
  secret: string;
  uri: string;
};

/** Ilk giriste QR icin sirri hazirlar; sayfa yenilenince ayni sir korunur. */
export async function ensureTotpEnrollment(): Promise<TotpEnrollment> {
  const user = await requireTotpEnrollment();
  const row = await prisma.user.findUnique({
    where: { id: user.id },
    select: { totpSecret: true, totpEnabled: true, email: true },
  });
  if (!row || row.totpEnabled) redirect("/");

  if (row.totpSecret) {
    const secret = openSecret(row.totpSecret);
    if (secret) return { secret, uri: totpUri(secret, row.email) };
  }

  const secret = generateTotpSecret();
  const updated = await prisma.user.updateMany({
    where: { id: user.id, totpEnabled: false, totpSecret: null },
    data: { totpSecret: sealSecret(secret), totpEnabled: false },
  });
  if (updated.count === 0) {
    const again = await prisma.user.findUnique({
      where: { id: user.id },
      select: { totpSecret: true, email: true },
    });
    if (!again?.totpSecret) redirect("/setup-2fa");
    const existing = openSecret(again.totpSecret);
    return { secret: existing, uri: totpUri(existing, again.email) };
  }
  return { secret, uri: totpUri(secret, row.email) };
}

export async function confirmTotpAction(_prev: TotpState, formData: FormData): Promise<TotpState> {
  const user = await requireTotpEnrollment();
  const code = String(formData.get("code") ?? "");
  const limitKey = `totp-enroll:${user.id}`;
  const limit = checkRateLimit(limitKey, TOTP_RULE);
  if (!limit.ok) {
    logRateLimited("totp-enroll", limitKey);
    return { error: tooManyAttemptsMessage(limit.retryAfterSeconds) };
  }

  const row = await prisma.user.findUnique({
    where: { id: user.id },
    select: { totpSecret: true, totpEnabled: true },
  });
  if (!row?.totpSecret) return { error: "Kurulum anahtarı bulunamadı. Sayfayı yenileyin." };
  if (row.totpEnabled) redirect("/");
  if (!verifyTotp(openSecret(row.totpSecret), code)) {
    return { error: "Doğrulama kodu hatalı." };
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { totpEnabled: true, sessionVersion: { increment: 1 } },
  });
  disconnectUser(user.id);
  await signOut({ redirect: false });
  redirect("/login?ok=2fa");
}
