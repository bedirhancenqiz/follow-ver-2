"use server";
import { log } from "@/lib/log";

import { AuthError, CredentialsSignin } from "next-auth";
import { z } from "zod";
import { signIn, verifyLoginPassword } from "@/lib/auth";
import {
  LOGIN_RULE,
  actionClientIp,
  peekRateLimit,
  tooManyAttemptsMessage,
} from "@/server/rate-limit";

export type LoginState = {
  error?: string;
  step?: "password" | "totp";
  values?: { email: string; password: string };
  stamp?: number;
};

const schema = z.object({
  email: z.email("Geçerli bir e-posta adresi girin."),
  password: z.string().min(1, "Şifre gerekli."),
});

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const raw = {
    email: String(formData.get("email") ?? "")
      .trim()
      .toLowerCase(),
    password: String(formData.get("password") ?? ""),
  };
  const parsed = schema.safeParse(raw);
  const step = formData.get("step") === "totp" ? "totp" : "password";
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Geçersiz bilgiler.",
      step: "password",
      stamp: Date.now(),
    };
  }

  // Hiz siniri hem e-posta hem IP bazindadir ve Auth.js authorize() icinde SAYILIR
  // (src/lib/auth.ts); burada yalnizca on kontrol yapilir ki kullaniciya kalan sure soylensin.
  const ip = await actionClientIp();
  const keys = [`login:ip:${ip}`, `login:pair:${ip}:${parsed.data.email}`];
  for (const key of keys) {
    const limit = peekRateLimit(key, LOGIN_RULE);
    if (!limit.ok) {
      return {
        error: tooManyAttemptsMessage(limit.retryAfterSeconds),
        step,
        values: { email: parsed.data.email, password: parsed.data.password },
        stamp: Date.now(),
      };
    }
  }

  if (step === "password") {
    const verified = await verifyLoginPassword(parsed.data.email, parsed.data.password, ip);
    if (!verified.ok) {
      return {
        error:
          verified.reason === "rate_limited"
            ? tooManyAttemptsMessage(verified.retryAfterSeconds ?? LOGIN_RULE.windowMs / 1000)
            : "E-posta veya şifre hatalı.",
        step: "password",
        values: { email: parsed.data.email, password: parsed.data.password },
        stamp: Date.now(),
      };
    }
    if (verified.totpEnabled) {
      return {
        step: "totp",
        values: { email: parsed.data.email, password: parsed.data.password },
        stamp: Date.now(),
      };
    }
    return finishSignIn(parsed.data.email, parsed.data.password, "", "/setup-2fa");
  }

  const totp = String(formData.get("totp") ?? "").trim();
  if (!/^\d{6}$/.test(totp.replace(/\s/g, ""))) {
    return {
      error: "6 haneli doğrulama kodunu girin.",
      step: "totp",
      values: { email: parsed.data.email, password: parsed.data.password },
      stamp: Date.now(),
    };
  }
  return finishSignIn(parsed.data.email, parsed.data.password, totp, "/", "totp");
}

async function finishSignIn(
  email: string,
  password: string,
  totp: string,
  redirectTo: string,
  step: "password" | "totp" = "password",
): Promise<LoginState> {
  try {
    await signIn("credentials", { email, password, totp, redirectTo });
    return {};
  } catch (err) {
    if (err instanceof CredentialsSignin && err.code === "rate_limited") {
      return {
        error: tooManyAttemptsMessage(LOGIN_RULE.windowMs / 1000),
        step,
        values: { email, password },
        stamp: Date.now(),
      };
    }
    if (err instanceof AuthError) {
      const wrongCredentials = err.type === "CredentialsSignin";
      if (!wrongCredentials) log.error("giriş hatası", { err });
      return {
        error: wrongCredentials
          ? step === "totp"
            ? "Doğrulama kodu hatalı."
            : "E-posta veya şifre hatalı."
          : "Giriş yapılamadı: sisteme şu anda ulaşılamıyor. Yöneticinize bildirin.",
        step,
        values: { email, password },
        stamp: Date.now(),
      };
    }
    throw err;
  }
}
