/**
 * Ek dosya turleri ve sinirlari. Bu modul saf: istemci bilesenleri de import edebilsin diye
 * disk islemleri (node:fs) src/lib/uploads.ts icinde tutulur.
 */

export const ATTACHMENT_MAX_BYTES = 25 * 1024 * 1024;

/**
 * Izinli uzanti listesi. Servis edilen icerik turu daima BU tablodan gelir;
 * tarayicinin bildirdigi mimeType'a guvenilmez. Calistirilabilir tipler ve
 * satir ici script calistirabilen SVG/HTML listede yoktur.
 */
const ATTACHMENT_MIME_BY_EXT: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  bmp: "image/bmp",
  pdf: "application/pdf",
  txt: "text/plain",
  md: "text/markdown",
  csv: "text/csv",
  log: "text/plain",
  json: "application/json",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  odt: "application/vnd.oasis.opendocument.text",
  ods: "application/vnd.oasis.opendocument.spreadsheet",
  zip: "application/zip",
  "7z": "application/x-7z-compressed",
  eml: "message/rfc822",
};

export const ALLOWED_ATTACHMENT_EXTENSIONS = Object.keys(ATTACHMENT_MIME_BY_EXT);

export function attachmentExtension(fileName: string): string | null {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  return ext in ATTACHMENT_MIME_BY_EXT ? ext : null;
}

export function attachmentMimeType(storedName: string): string {
  const ext = storedName.split(".").pop()?.toLowerCase() ?? "";
  return ATTACHMENT_MIME_BY_EXT[ext] ?? "application/octet-stream";
}

export function isPreviewableImage(mimeType: string): boolean {
  return mimeType.startsWith("image/");
}
