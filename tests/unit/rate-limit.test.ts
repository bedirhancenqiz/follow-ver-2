import { beforeEach, describe, expect, it } from "vitest";
import {
  HTTP_RULE,
  LOGIN_RULE,
  MAIL_GLOBAL_RULE,
  checkRateLimit,
  clearRateLimits,
  peekRateLimit,
  resetRateLimit,
  tooManyAttemptsMessage,
} from "@/server/rate-limit";

/** Güvenlik kontrol listesi: rate limit (giriş, davet). */

beforeEach(() => clearRateLimits());

describe("ön kontrol (peek)", () => {
  it("sayacı artırmaz", () => {
    const rule = { limit: 2, windowMs: 60_000 };
    for (let i = 0; i < 10; i++) expect(peekRateLimit("p", rule).ok).toBe(true);
    expect(checkRateLimit("p", rule).remaining).toBe(1);
  });

  it("limit dolduğunda bir sonraki denemenin reddedileceğini söyler", () => {
    const rule = { limit: 2, windowMs: 60_000 };
    checkRateLimit("p", rule);
    expect(peekRateLimit("p", rule).ok).toBe(true);
    checkRateLimit("p", rule);
    const peeked = peekRateLimit("p", rule);
    expect(peeked.ok).toBe(false);
    expect(peeked.retryAfterSeconds).toBeGreaterThan(0);
    // peek ile check ayni karari verir.
    expect(checkRateLimit("p", rule).ok).toBe(false);
  });
});

describe("kayan pencere", () => {
  it("limite kadar izin verir, sonrasında reddeder", () => {
    const rule = { limit: 3, windowMs: 60_000 };
    expect(checkRateLimit("k", rule).ok).toBe(true);
    expect(checkRateLimit("k", rule).ok).toBe(true);
    expect(checkRateLimit("k", rule).ok).toBe(true);
    const blocked = checkRateLimit("k", rule);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("kalan hak doğru sayılır", () => {
    const rule = { limit: 3, windowMs: 60_000 };
    expect(checkRateLimit("k", rule).remaining).toBe(2);
    expect(checkRateLimit("k", rule).remaining).toBe(1);
    expect(checkRateLimit("k", rule).remaining).toBe(0);
  });

  it("farklı anahtarlar birbirini etkilemez", () => {
    const rule = { limit: 1, windowMs: 60_000 };
    expect(checkRateLimit("a", rule).ok).toBe(true);
    expect(checkRateLimit("b", rule).ok).toBe(true);
    expect(checkRateLimit("a", rule).ok).toBe(false);
  });

  it("pencere dolunca sayaç sıfırlanır", () => {
    const rule = { limit: 1, windowMs: 1 };
    expect(checkRateLimit("k", rule).ok).toBe(true);
    const start = Date.now();
    while (Date.now() - start < 5) {
      /* pencerenin dolmasını bekle */
    }
    expect(checkRateLimit("k", rule).ok).toBe(true);
  });

  it("başarılı işlem sayacı sıfırlar (doğru şifreyle giriş)", () => {
    const rule = { limit: 2, windowMs: 60_000 };
    checkRateLimit("login:x", rule);
    checkRateLimit("login:x", rule);
    expect(checkRateLimit("login:x", rule).ok).toBe(false);
    resetRateLimit("login:x");
    expect(checkRateLimit("login:x", rule).ok).toBe(true);
  });
});

describe("200 kullanıcı sınırları", () => {
  it("genel HTTP ve e-posta tavanı ofis kullanımını kesmez", () => {
    expect(HTTP_RULE).toEqual({ limit: 600, windowMs: 60_000 });
    expect(MAIL_GLOBAL_RULE).toEqual({ limit: 4000, windowMs: 60 * 60_000 });
  });
});

describe("giriş kuralı", () => {
  it("5 dakikada 5 deneme", () => {
    expect(LOGIN_RULE).toEqual({ limit: 5, windowMs: 5 * 60_000 });
  });

  it("6. deneme reddedilir", () => {
    for (let i = 0; i < 5; i++) expect(checkRateLimit("login:test", LOGIN_RULE).ok).toBe(true);
    expect(checkRateLimit("login:test", LOGIN_RULE).ok).toBe(false);
  });
});

describe("kullanıcı mesajı", () => {
  it("saniyeyi dakikaya yuvarlar", () => {
    expect(tooManyAttemptsMessage(90)).toContain("2 dakika");
    expect(tooManyAttemptsMessage(30)).toContain("1 dakika");
  });
});
