import { randomBytes, randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

/** Yuklemeler dis CDN'e degil, Docker volume'una bagli yerel diske yazilir. */
export function uploadRoot(): string {
  // turbopackIgnore: yol calisma aninda ortamdan gelir; Turbopack aksi halde tum projeyi izler.
  return path.resolve(/* turbopackIgnore: true */ process.env.UPLOAD_DIR ?? "/data/uploads");
}

export function avatarDir(): string {
  return path.join(uploadRoot(), "avatars");
}

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

const AVATAR_EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

const MIME_BY_EXT: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
};

// Diskteki ad her zaman uygulama tarafindan uretilir; disaridan gelen ad bu kaliba uymali
// (yol gezinmesi engellenir).
const AVATAR_NAME_RE = /^[0-9a-f]{32}\.(png|jpg|webp|gif)$/;

export function avatarExtension(mimeType: string): string | null {
  return AVATAR_EXT[mimeType] ?? null;
}

export function avatarUrl(storedName: string | null | undefined): string | null {
  return storedName ? `/api/avatars/${storedName}` : null;
}

/** Dosyayi diske yazar ve saklanan adi dondurur. Tur/boyut kontrolu cagirana aittir. */
export async function saveAvatar(file: File, ext: string): Promise<string> {
  const storedName = `${randomBytes(16).toString("hex")}.${ext}`;
  await mkdir(avatarDir(), { recursive: true });
  await writeFile(path.join(avatarDir(), storedName), Buffer.from(await file.arrayBuffer()), {
    mode: 0o640,
  });
  return storedName;
}

export async function deleteAvatar(storedName: string | null | undefined): Promise<void> {
  if (!storedName || !AVATAR_NAME_RE.test(storedName)) return;
  await unlink(path.join(avatarDir(), storedName)).catch(() => {
    // dosya zaten yoksa sorun degil
  });
}

export async function readAvatar(
  storedName: string,
): Promise<{ data: Buffer; contentType: string } | null> {
  if (!AVATAR_NAME_RE.test(storedName)) return null;
  const ext = storedName.split(".").pop()!;
  try {
    const data = await readFile(path.join(avatarDir(), storedName));
    return { data, contentType: MIME_BY_EXT[ext] };
  } catch {
    return null;
  }
}

// ---------- Gorev / yorum ekleri ----------

export function attachmentDir(): string {
  return path.join(uploadRoot(), "attachments");
}

const STORED_NAME_RE = /^[0-9a-f-]{36}\.[0-9a-z]{1,5}$/;

/** Dosyayi UUID adiyla diske yazar; orijinal ad veritabaninda tutulur. */
export async function saveAttachment(file: File, ext: string): Promise<string> {
  const storedName = `${randomUUID()}.${ext}`;
  await mkdir(attachmentDir(), { recursive: true });
  await writeFile(path.join(attachmentDir(), storedName), Buffer.from(await file.arrayBuffer()), {
    mode: 0o640,
  });
  return storedName;
}

export async function deleteAttachmentFile(storedName: string): Promise<void> {
  if (!STORED_NAME_RE.test(storedName)) return;
  await unlink(path.join(attachmentDir(), storedName)).catch(() => {
    // dosya zaten yoksa sorun degil
  });
}

/** Route handler'a stream vermek icin dosya yolu (ad kalibi disindaysa null). */
export function attachmentPath(storedName: string): string | null {
  if (!STORED_NAME_RE.test(storedName)) return null;
  return path.join(attachmentDir(), storedName);
}
