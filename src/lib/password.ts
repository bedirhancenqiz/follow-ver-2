import { createHash, randomBytes } from "node:crypto";

// Karisiklik yaratan karakterler (0/O, 1/l/I) cikarildi.
const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function generateTempPassword(length = 12): string {
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}

export function generateToken(): string {
  return randomBytes(32).toString("hex");
}

/** Sifre sifirlama token'lari veritabaninda duz degil, ozet olarak saklanir. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
