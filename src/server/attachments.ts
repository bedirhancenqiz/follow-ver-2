import {
  ALLOWED_ATTACHMENT_EXTENSIONS,
  ATTACHMENT_MAX_BYTES,
  attachmentExtension,
  attachmentMimeType,
} from "@/lib/attachment-types";
import { prisma } from "@/lib/prisma";
import { deleteAttachmentFile, saveAttachment } from "@/lib/uploads";
import { SIGNATURE_HEAD_BYTES, matchesExtension } from "@/server/file-signature";
import { assertUploadQuota } from "@/server/upload-quota";

export type PreparedAttachment = {
  fileName: string;
  storedName: string;
  mimeType: string;
  size: number;
  uploaderId: string;
};

/** Bos dosya alanlari (secim yapilmadan gonderilen input'lar) elenir. */
export function collectFiles(formData: FormData, field = "files"): File[] {
  return formData.getAll(field).filter((v): v is File => v instanceof File && v.size > 0);
}

/** Tarayicinin verdigi ad yol icerebilir; yalnizca dosya adi saklanir. */
function safeFileName(name: string): string {
  return (name.split(/[\\/]/).pop() ?? "dosya").slice(0, 200);
}

/**
 * Dosyalari once dogrular, sonra diske yazar. Yaziya basladiktan sonra hata olursa
 * yarim kalan dosyalar temizlenir; veritabani satirlarini cagiran olusturur.
 */
export async function saveAttachments(
  files: File[],
  uploaderId: string,
): Promise<{ error: string } | { attachments: PreparedAttachment[] }> {
  if (files.length > 10) {
    return { error: "Bir seferde en fazla 10 dosya yüklenebilir." };
  }
  const incoming = files.reduce((sum, file) => sum + file.size, 0);
  const quotaError = await assertUploadQuota(uploaderId, incoming);
  if (quotaError) return { error: quotaError };

  const prepared: { file: File; ext: string }[] = [];
  for (const file of files) {
    const ext = attachmentExtension(file.name);
    if (!ext) {
      return {
        error: `"${safeFileName(file.name)}" için izin verilmeyen dosya türü. İzinli uzantılar: ${ALLOWED_ATTACHMENT_EXTENSIONS.join(", ")}`,
      };
    }
    if (file.size > ATTACHMENT_MAX_BYTES) {
      return { error: `"${safeFileName(file.name)}" 25 MB sınırını aşıyor.` };
    }
    // Uzanti tek basina yetmez: icerigin ilk baytlari da uzantiyla tutarli olmali,
    // yoksa zararli bir dosya ".png" adiyla yuklenebilirdi.
    const head = new Uint8Array(await file.slice(0, SIGNATURE_HEAD_BYTES).arrayBuffer());
    if (!matchesExtension(head, ext)) {
      return {
        error: `"${safeFileName(file.name)}" içeriği uzantısıyla uyuşmuyor. Dosya bozuk olabilir veya uzantısı değiştirilmiş.`,
      };
    }
    prepared.push({ file, ext });
  }

  const attachments: PreparedAttachment[] = [];
  try {
    for (const { file, ext } of prepared) {
      const storedName = await saveAttachment(file, ext);
      attachments.push({
        fileName: safeFileName(file.name),
        storedName,
        mimeType: attachmentMimeType(storedName),
        size: file.size,
        uploaderId,
      });
    }
  } catch (err) {
    await removeAttachmentFiles(attachments.map((a) => a.storedName));
    throw err;
  }
  return { attachments };
}

/**
 * Gorev silinmeden ONCE cagrilir: gorevin kendi ekleri + yorumlarinin ekleri. Veritabani
 * satirlari cascade ile silinir ama diskteki dosya silinmez; adlar onceden toplanmazsa
 * dosyalar sonsuza dek diskte kalir (silinen icerigin kopyasi + disk sismesi).
 */
export async function storedNamesOfTask(taskId: string): Promise<string[]> {
  const rows = await prisma.attachment.findMany({
    where: { OR: [{ taskId }, { comment: { taskId } }] },
    select: { storedName: true },
  });
  return rows.map((row) => row.storedName);
}

/** Proje silinmeden ONCE cagrilir: gorev, yorum ve sohbet mesaji eklerinin tamami. */
export async function storedNamesOfProject(projectId: string): Promise<string[]> {
  const rows = await prisma.attachment.findMany({
    where: {
      OR: [
        { task: { projectId } },
        { comment: { task: { projectId } } },
        { message: { channel: { projectId } } },
      ],
    },
    select: { storedName: true },
  });
  return rows.map((row) => row.storedName);
}

export async function removeAttachmentFiles(storedNames: string[]): Promise<void> {
  await Promise.all(storedNames.map((name) => deleteAttachmentFile(name)));
}
