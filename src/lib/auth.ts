import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { authConfig } from "@/lib/auth.config";
import { CLIENT_IP_HEADER } from "@/server/ip-guard";
import { LOGIN_RULE, checkRateLimit, logRateLimited, resetRateLimit } from "@/server/rate-limit";

/** Giris hiz siniri asildi. `code` loginAction'da ayirt edilir (bkz. (auth)/login/actions.ts). */
export class RateLimitedSignin extends CredentialsSignin {
  code = "rate_limited";
}

const credentialsSchema = z.object({
  email: z.email().transform((v) => v.trim().toLowerCase()),
  password: z.string().min(1),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        email: { label: "E-posta", type: "email" },
        password: { label: "Şifre", type: "password" },
      },
      async authorize(raw, request) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;

        // Hiz siniri BURADA sayilir, form action'inda degil: Auth.js'in kendi ucu
        // (/api/auth/callback/credentials) dogrudan cagrilarak sinir atlatilamaz.
        // E-posta bazli sinir tek hesaba yonelik denemeyi, IP bazli sinir hesap taramasini
        // yavaslatir. IP'yi server.ts cozup dahili basliga yazar (disaridan uydurulamaz).
        const ip = request?.headers?.get(CLIENT_IP_HEADER)?.trim() || "unknown";
        const limitKeys = [`login:email:${parsed.data.email}`, `login:ip:${ip}`];
        for (const key of limitKeys) {
          if (!checkRateLimit(key, LOGIN_RULE).ok) {
            logRateLimited("login", key);
            throw new RateLimitedSignin();
          }
        }

        const user = await prisma.user.findUnique({
          where: { email: parsed.data.email },
        });
        if (!user || !user.isActive) return null;

        const ok = await compare(parsed.data.password, user.passwordHash);
        if (!ok) return null;

        // Dogru sifreyi giren kullanici cezalandirilmaz.
        for (const key of limitKeys) resetRateLimit(key);

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          sessionVersion: user.sessionVersion,
        };
      },
    }),
  ],
});
