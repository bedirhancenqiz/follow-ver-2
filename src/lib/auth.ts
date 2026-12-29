import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare, hashSync } from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { authConfig } from "@/lib/auth.config";
import { CLIENT_IP_HEADER } from "@/server/ip-guard";
import {
  LOGIN_RULE,
  TOTP_RULE,
  checkRateLimit,
  logRateLimited,
  peekRateLimit,
  resetRateLimit,
} from "@/server/rate-limit";
import { openSecret } from "@/lib/secret-box";
import { verifyTotp } from "@/lib/totp";

/** Kullanici yokken de bcrypt calisir; yanit suresi hesabin varligini ele vermez. */
const DUMMY_HASH = hashSync("follow-dummy-password-not-used", 12);

/** Giris hiz siniri asildi. `code` loginAction'da ayirt edilir (bkz. (auth)/login/actions.ts). */
export class RateLimitedSignin extends CredentialsSignin {
  code = "rate_limited";
}

const credentialsSchema = z.object({
  email: z.email().transform((v) => v.trim().toLowerCase()),
  password: z.string().min(1),
});

export const { handlers, auth, signIn, signOut, unstable_update } = NextAuth({
  ...authConfig,
  callbacks: {
    ...authConfig.callbacks,
    async jwt(params) {
      const token = await authConfig.callbacks.jwt(params);
      if (!token || params.trigger !== "update" || typeof token.id !== "string") return token;

      // Istemcinin gonderdigi session verisine guvenilmez; bayraklar DB'den yazilir.
      const row = await prisma.user.findUnique({
        where: { id: token.id },
        select: {
          isActive: true,
          role: true,
          sessionVersion: true,
          mustChangePassword: true,
          totpEnabled: true,
        },
      });
      if (!row?.isActive) return token;
      token.role = row.role;
      token.sv = row.sessionVersion;
      token.mcp = row.mustChangePassword;
      token.tfa = row.totpEnabled;
      return token;
    },
  },
  providers: [
    Credentials({
      credentials: {
        email: { label: "E-posta", type: "email" },
        password: { label: "Şifre", type: "password" },
        totp: { label: "Doğrulama kodu", type: "text" },
      },
      async authorize(raw, request) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;

        // Hiz siniri BURADA sayilir. Anahtar e-posta tek basina degil: saldirgan
        // kurbanin adresine yanlis sifre yazarak hesabi kilitleyemesin.
        const ip = request?.headers?.get(CLIENT_IP_HEADER)?.trim() || "unknown";
        const limitKeys = [`login:ip:${ip}`, `login:pair:${ip}:${parsed.data.email}`];
        for (const key of limitKeys) {
          if (!checkRateLimit(key, LOGIN_RULE).ok) {
            logRateLimited("login", key);
            throw new RateLimitedSignin();
          }
        }

        const user = await prisma.user.findUnique({
          where: { email: parsed.data.email },
        });
        const passwordOk = await compare(
          parsed.data.password,
          user?.passwordHash && user.passwordHash !== "!" ? user.passwordHash : DUMMY_HASH,
        );
        if (!user || !user.isActive || !passwordOk) return null;

        if (user.totpEnabled) {
          const totpKey = `totp:${user.id}:${ip}`;
          if (!checkRateLimit(totpKey, TOTP_RULE).ok) {
            logRateLimited("totp", totpKey);
            throw new RateLimitedSignin();
          }
          const code = typeof raw?.totp === "string" ? raw.totp : "";
          if (!verifyTotp(openSecret(user.totpSecret), code)) return null;
          resetRateLimit(totpKey);
        }

        for (const key of limitKeys) resetRateLimit(key);

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          sessionVersion: user.sessionVersion,
          mustChangePassword: user.mustChangePassword,
          totpEnabled: user.totpEnabled,
        };
      },
    }),
  ],
});

export type PasswordLoginResult =
  | { ok: false; reason: "invalid" | "rate_limited"; retryAfterSeconds?: number }
  | { ok: true; totpEnabled: boolean };

/**
 * Iki adimli girisin ilk adimi: sifreyi dogrular, oturum acmaz.
 * TOTP kayitliysa kod ikinci adimda authorize() icinde istenir.
 */
export async function verifyLoginPassword(
  email: string,
  password: string,
  ip: string,
): Promise<PasswordLoginResult> {
  const limitKeys = [`login:ip:${ip}`, `login:pair:${ip}:${email}`];
  for (const key of limitKeys) {
    const limit = peekRateLimit(key, LOGIN_RULE);
    if (!limit.ok) {
      return { ok: false, reason: "rate_limited", retryAfterSeconds: limit.retryAfterSeconds };
    }
  }

  const user = await prisma.user.findUnique({ where: { email } });
  const passwordOk = await compare(
    password,
    user?.passwordHash && user.passwordHash !== "!" ? user.passwordHash : DUMMY_HASH,
  );
  if (!user || !user.isActive || !passwordOk) {
    // Ilk adim authorize()'a ulasmadan biter; basarisiz sifre burada sayilir.
    for (const key of limitKeys) {
      const limit = checkRateLimit(key, LOGIN_RULE);
      if (!limit.ok) logRateLimited("login", key);
    }
    return { ok: false, reason: "invalid" };
  }
  return { ok: true, totpEnabled: user.totpEnabled };
}
