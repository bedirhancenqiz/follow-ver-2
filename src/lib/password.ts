import { createHash, randomBytes } from "node:crypto";

// Karisiklik yaratan karakterler (0/O, 1/l/I) cikarildi.
const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function generateTempPassword(length = 16): string {
  const size = Math.max(length, 12);
  const lower = "abcdefghjkmnpqrstuvwxyz";
  const upper = "ABCDEFGHJKMNPQRSTUVWXYZ";
  const digits = "23456789";
  const bytes = randomBytes(size);
  const chars = [
    lower[bytes[0]! % lower.length]!,
    upper[bytes[1]! % upper.length]!,
    digits[bytes[2]! % digits.length]!,
  ];
  for (let i = 3; i < size; i++) chars.push(ALPHABET[bytes[i]! % ALPHABET.length]!);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = bytes[i]! % (i + 1);
    [chars[i], chars[j]] = [chars[j]!, chars[i]!];
  }
  return chars.join("");
}

export function generateToken(): string {
  return randomBytes(32).toString("hex");
}

/** Sifre sifirlama token'lari veritabaninda duz degil, ozet olarak saklanir. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
