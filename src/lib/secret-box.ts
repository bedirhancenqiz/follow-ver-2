import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";

const PREFIX = "enc:v1:";

function key(): Buffer {
  const secret = process.env.SECRETS_KEY?.trim() || process.env.AUTH_SECRET?.trim();
  if (!secret) {
    throw new Error("SECRETS_KEY veya AUTH_SECRET tanımlı değil; sırlar şifrelenemez.");
  }
  return scryptSync(secret, "follow-secret-box", 32);
}

/** Düz metni AES-256-GCM ile mühürler. Aynı girdi her seferinde farklı çıktı üretir. */
export function sealSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

/** Mühürlü değeri açar. Eski düz metin kayıtlar olduğu gibi döner (sonraki kayıtta mühürlenir). */
export function openSecret(stored: string | null | undefined): string {
  if (!stored) return "";
  if (!stored.startsWith(PREFIX)) return stored;
  const [ivPart, tagPart, dataPart] = stored.slice(PREFIX.length).split(".");
  if (!ivPart || !tagPart || !dataPart) throw new Error("Şifreli sır okunamadı.");
  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(ivPart, "base64url"));
  decipher.setAuthTag(Buffer.from(tagPart, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(dataPart, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}
