import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, getProjectAccess } from "@/lib/dal";
import { attachmentMimeType, isPreviewableImage } from "@/lib/attachment-types";
import { attachmentPath } from "@/lib/uploads";

/**
 * Ek dosyalari diskten stream eder. Erisim yalnizca dosyanin bagli oldugu
 * projenin uyelerine acik; uye olmayana 404 doner (dosyanin varligi sizmaz).
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getCurrentUser())) {
    return new Response("Yetkisiz", { status: 401 });
  }

  const { id } = await params;
  const attachment = await prisma.attachment.findUnique({
    where: { id },
    select: {
      fileName: true,
      storedName: true,
      task: { select: { projectId: true } },
      comment: { select: { task: { select: { projectId: true } } } },
      message: { select: { channel: { select: { projectId: true } } } },
    },
  });

  const projectId =
    attachment?.task?.projectId ??
    attachment?.comment?.task.projectId ??
    attachment?.message?.channel.projectId ??
    null;
  if (!attachment || !projectId || !(await getProjectAccess(projectId))) {
    return new Response("Bulunamadı", { status: 404 });
  }

  const filePath = attachmentPath(attachment.storedName);
  const stats = filePath ? await stat(filePath).catch(() => null) : null;
  if (!filePath || !stats) {
    return new Response("Bulunamadı", { status: 404 });
  }

  // Icerik turu daima uzanti tablosundan gelir; yuklerken gelen mimeType'a guvenilmez.
  const mimeType = attachmentMimeType(attachment.storedName);
  const inline =
    isPreviewableImage(mimeType) && request.nextUrl.searchParams.get("download") !== "1";
  const stream = Readable.toWeb(createReadStream(filePath)) as ReadableStream<Uint8Array>;

  return new Response(stream, {
    headers: {
      "content-type": mimeType,
      "content-length": String(stats.size),
      "content-disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(attachment.fileName)}`,
      // Icerik kisiye ozel: onbellek anahtarina oturum cookie'si de girer, boylece
      // ayni tarayicida kullanici degistiginde onceki kullanicinin dosyasi servis edilmez.
      "cache-control": "private, max-age=3600",
      vary: "Cookie",
      "x-content-type-options": "nosniff",
    },
  });
}
