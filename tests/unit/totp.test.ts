import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { totpCode, verifyTotp } from "@/lib/totp";
import { openSecret, sealSecret } from "@/lib/secret-box";

/** RFC 6238 SHA1 test sırrı (ASCII "12345678901234567890"). */
const RFC_SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

function hotp6(secretBase32: string, counter: number): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const char of secretBase32) {
    value = (value << 5) | alphabet.indexOf(char);
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  const buf = Buffer.alloc(8);
  buf.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  buf.writeUInt32BE(counter >>> 0, 4);
  const hmac = createHmac("sha1", Buffer.from(bytes)).update(buf).digest();
  const offset = hmac[hmac.length - 1]! & 0x0f;
  const bin =
    ((hmac[offset]! & 0x7f) << 24) |
    ((hmac[offset + 1]! & 0xff) << 16) |
    ((hmac[offset + 2]! & 0xff) << 8) |
    (hmac[offset + 3]! & 0xff);
  return String(bin % 1_000_000).padStart(6, "0");
}

describe("TOTP", () => {
  it("RFC 6238 vektörünü kabul eder", () => {
    const now = 59_000;
    const code = hotp6(RFC_SECRET, Math.floor(now / 1000 / 30));
    expect(verifyTotp(RFC_SECRET, code, now)).toBe(true);
    expect(verifyTotp(RFC_SECRET, "000000", now)).toBe(false);
  });

  it("üretilen kod aynı pencerede doğrulanır", () => {
    const now = 59_000;
    expect(verifyTotp(RFC_SECRET, totpCode(RFC_SECRET, now), now)).toBe(true);
  });
});

describe("secret-box", () => {
  it("mühürlenen değer geri açılır ve düz metinden farklıdır", () => {
    process.env.AUTH_SECRET ??= "test-secret-en-az-32-karakter-olsun-diye";
    const sealed = sealSecret("smtp-gizli");
    expect(sealed.startsWith("enc:v1:")).toBe(true);
    expect(sealed).not.toContain("smtp-gizli");
    expect(openSecret(sealed)).toBe("smtp-gizli");
  });

  it("eski düz metin kayıtları olduğu gibi okur", () => {
    expect(openSecret("duz-metin")).toBe("duz-metin");
  });
});
