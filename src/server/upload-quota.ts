import { readdir, stat, statfs } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { avatarDir, uploadRoot } from "@/lib/uploads";

const USER_QUOTA = Number.parseInt(process.env.UPLOAD_USER_QUOTA_MB ?? "200", 10) * 1024 * 1024;
const TOTAL_QUOTA = Number.parseInt(process.env.UPLOAD_TOTAL_QUOTA_MB ?? "40960", 10) * 1024 * 1024;
const MIN_FREE_BYTES = 200 * 1024 * 1024;

async function dirSize(dir: string): Promise<number> {
  let total = 0;
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) total += await dirSize(full);
    else {
      const info = await stat(full).catch(() => null);
      if (info) total += info.size;
    }
  }
  return total;
}

/** Kota veya disk dolmak üzereyse Türkçe hata metni döner. */
export async function assertUploadQuota(
  uploaderId: string,
  incomingBytes: number,
): Promise<string | null> {
  if (incomingBytes <= 0) return null;

  const userUsed = await prisma.attachment.aggregate({
    where: { uploaderId },
    _sum: { size: true },
  });
  if ((userUsed._sum.size ?? 0) + incomingBytes > USER_QUOTA) {
    return "Kişisel yükleme kotanız doldu. Eski dosyaları silip yeniden deneyin.";
  }

  const diskUsed = await dirSize(uploadRoot());
  if (diskUsed + incomingBytes > TOTAL_QUOTA) {
    return "Sunucu yükleme kotası doldu. Yöneticinize bildirin.";
  }

  const fs = await statfs(uploadRoot()).catch(() => null);
  if (fs && fs.bavail * fs.bsize < MIN_FREE_BYTES + incomingBytes) {
    return "Sunucuda yeterli boş disk alanı yok.";
  }
  return null;
}

export async function avatarQuotaError(incomingBytes: number): Promise<string | null> {
  const used = await dirSize(avatarDir());
  if (used + incomingBytes > TOTAL_QUOTA) {
    return "Sunucu yükleme kotası doldu. Yöneticinize bildirin.";
  }
  return null;
}
