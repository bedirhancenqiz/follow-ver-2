"use server";
import { log } from "@/lib/log";

import { AuthError } from "next-auth";
import { z } from "zod";
import { signIn } from "@/lib/auth";
import {
  LOGIN_RULE,
  actionClientIp,
  checkRateLimit,
  logRateLimited,
  resetRateLimit,
  tooManyAttemptsMessage,
} from "@/server/rate-limit";

export type LoginState = {
  error?: string;
  values?: { email: string };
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
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Geçersiz bilgiler.",
      values: { email: raw.email },
    };
  }

  // Hiz siniri: hem e-posta hem IP bazinda. E-posta bazli sinir tek hesaba yonelik
  // sifre denemesini, IP bazli sinir cok sayida hesabi tarayan saldiriyi yavaslatir.
  const ip = await actionClientIp();
  const keys = [`login:email:${parsed.data.email}`, `login:ip:${ip}`];
  for (const key of keys) {
    const limit = checkRateLimit(key, LOGIN_RULE);
    if (!limit.ok) {
      logRateLimited("login", key);
      return {
        error: tooManyAttemptsMessage(limit.retryAfterSeconds),
        values: { email: raw.email },
      };
    }
  }

  try {
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirectTo: "/",
    });
    return {};
  } catch (err) {
    if (err instanceof AuthError) {
      // CredentialsSignin = kimlik bilgisi hatali; digerleri sistem hatasidir
      // (ör. veritabanina ulasilamiyor), kullaniciyi yaniltmamak icin ayrilir.
      const wrongCredentials = err.type === "CredentialsSignin";
      if (!wrongCredentials) log.error("giriş hatası", { err });
      return {
        error: wrongCredentials
          ? "E-posta veya şifre hatalı."
          : "Giriş yapılamadı: sisteme şu anda ulaşılamıyor. Yöneticinize bildirin.",
        values: { email: raw.email },
      };
    }
    // signIn basarili olunca redirect() firlatir; bunu yukariya iletmeliyiz.
    // Basarili giris sayaclari sifirlar, dogru sifreyi giren kullanici cezalandirilmaz.
    for (const key of keys) resetRateLimit(key);
    throw err;
  }
}
