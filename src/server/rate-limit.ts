import { log } from "@/lib/log";
import { CLIENT_IP_HEADER } from "@/server/ip-guard";

/**
 * Basit kayan pencere hiz siniri (bellek ici).
 *
 * Tek instance varsayimi: uygulama tek Node surecinde calisir (server.ts), yani
 * sayaclari paylasmak icin Redis gerekmez. Surec yeniden baslarsa sayaclar sifirlanir;
 * bu kabul edilebilir, cunku amac otomatik deneme saldirilarini yavaslatmak.
 *
 * Sayac globalThis'te tutulur: custom server (tsx) ile Next'in kendi paketi ayri modul
 * ornekleri olusturur, ikisi de ayni sureci paylasir (bkz. src/lib/prisma.ts).
 */

type Hit = { count: number; resetAt: number };
type RateLimitGlobal = { __followRateLimit?: Map<string, Hit> };

const store = ((globalThis as RateLimitGlobal).__followRateLimit ??= new Map<string, Hit>());

/** Bellek sizintisi olmasin diye suresi dolmus kayitlar ara sira temizlenir. */
let lastSweep = 0;
function sweep(now: number): void {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [key, hit] of store) {
    if (hit.resetAt <= now) store.delete(key);
  }
}

export type RateLimitRule = {
  /** Pencere basina izin verilen deneme sayisi. */
  limit: number;
  /** Pencere uzunlugu (ms). */
  windowMs: number;
};

export type RateLimitResult = {
  ok: boolean;
  /** Kalan deneme hakki. */
  remaining: number;
  /** Sinir asildiysa kac saniye sonra tekrar denenebilir. */
  retryAfterSeconds: number;
};

export function checkRateLimit(key: string, rule: RateLimitRule): RateLimitResult {
  const now = Date.now();
  sweep(now);

  const hit = store.get(key);
  if (!hit || hit.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + rule.windowMs });
    return { ok: true, remaining: rule.limit - 1, retryAfterSeconds: 0 };
  }

  hit.count += 1;
  if (hit.count > rule.limit) {
    return {
      ok: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((hit.resetAt - now) / 1000)),
    };
  }
  return { ok: true, remaining: rule.limit - hit.count, retryAfterSeconds: 0 };
}

/**
 * Sayaci ARTIRMADAN "bir sonraki deneme reddedilir mi?" sorusunu yanitlar. Sayimin tek
 * yerde (ör. Auth.js authorize) yapildigi akislarda on kontrol icin kullanilir.
 */
export function peekRateLimit(key: string, rule: RateLimitRule): RateLimitResult {
  const now = Date.now();
  const hit = store.get(key);
  if (!hit || hit.resetAt <= now) {
    return { ok: true, remaining: rule.limit, retryAfterSeconds: 0 };
  }
  if (hit.count >= rule.limit) {
    return {
      ok: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((hit.resetAt - now) / 1000)),
    };
  }
  return { ok: true, remaining: rule.limit - hit.count, retryAfterSeconds: 0 };
}

/** Basarili islemden sonra sayaci sifirlar (ör. dogru sifreyle giris). */
export function resetRateLimit(key: string): void {
  store.delete(key);
}

/** Yalnizca testler icin: tum sayaclari temizler. */
export function clearRateLimits(): void {
  store.clear();
}

// ---------- Kurallar ----------

/** Giris: IP ve IP+e-posta icin 5 dakikada 5 deneme. Yalnizca e-posta anahtari yok: baskasinin hesabi kilitlenemesin. */
export const LOGIN_RULE: RateLimitRule = { limit: 5, windowMs: 5 * 60_000 };

/** Genel HTTP: IP basina dakikada 300 istek. */
export const HTTP_RULE: RateLimitRule = { limit: 300, windowMs: 60_000 };

/** Socket.io el sikismasi: IP basina dakikada 30. */
export const SOCKET_RULE: RateLimitRule = { limit: 30, windowMs: 60_000 };

/** Ayni aliciya saatte en fazla 30 e-posta. */
export const MAIL_SEND_RULE: RateLimitRule = { limit: 30, windowMs: 60 * 60_000 };

/** TOTP denemesi. */
export const TOTP_RULE: RateLimitRule = { limit: 8, windowMs: 15 * 60_000 };

/** Sifre sifirlama istegi: e-posta bombardimanini engeller. */
export const PASSWORD_RESET_RULE: RateLimitRule = { limit: 3, windowMs: 15 * 60_000 };

/** Davet gonderme: yonetici basina saatte 20 davet. */
export const INVITE_RULE: RateLimitRule = { limit: 20, windowMs: 60 * 60_000 };

/** Oturum icinden sifre degistirme: mevcut sifre tahminini yavaslatir. */
export const PASSWORD_CHANGE_RULE: RateLimitRule = { limit: 5, windowMs: 15 * 60_000 };

/** Gorevi e-posta ile gonderme: kullanici basina saatte 20 gonderim (her biri en fazla 20 alici). */
export const TASK_EMAIL_RULE: RateLimitRule = { limit: 20, windowMs: 60 * 60_000 };

/** Davet/sifre sifirlama token'i deneme: token tahminini engeller. */
export const TOKEN_ATTEMPT_RULE: RateLimitRule = { limit: 10, windowMs: 15 * 60_000 };

export function tooManyAttemptsMessage(seconds: number): string {
  const minutes = Math.ceil(seconds / 60);
  return `Çok fazla deneme yapıldı. ${minutes} dakika sonra tekrar deneyin.`;
}

/** Sinir asildiginda log'a duser: saldiri tespiti icin. */
export function logRateLimited(scope: string, key: string): void {
  log.warn("hız sınırı aşıldı", { scope, key });
}

/**
 * Server action icinde istemci IP'si. server.ts gercek IP'yi cozup CLIENT_IP_HEADER'a
 * yazar (disaridan gelen ayni baslik daima ezilir), burada yalnizca okunur.
 * Bulunamazsa "unknown" doner; o durumda sinir tum anonim isteklerde ortak olur.
 */
export async function actionClientIp(): Promise<string> {
  const { headers } = await import("next/headers");
  const h = await headers();
  return h.get(CLIENT_IP_HEADER)?.trim() || "unknown";
}
