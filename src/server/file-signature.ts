/**
 * Dosya icerigi imza (magic bytes) dogrulamasi.
 *
 * Uzanti izin listesi tek basina yetmez: saldirgan zararli bir dosyayi ".png" adiyla
 * yukleyebilir. Burada dosyanin ilk baytlari beklenen imzayla karsilastirilir.
 *
 * Kapsam bilincli olarak sinirlidir: yalnizca imzasi sabit olan binary turler kontrol
 * edilir. Duz metin turlerinin (txt, md, csv, log, json) imzasi yoktur; onlar icin
 * "icerikte NUL bayti olmamali" kurali uygulanir, boylece binary bir dosya .txt adiyla
 * gecemez.
 */

type Signature = {
  /** Beklenen baytlar; null olan konum "herhangi bir bayt" demektir. */
  bytes: (number | null)[];
  offset?: number;
};

const ZIP: Signature = { bytes: [0x50, 0x4b] }; // PK — docx/xlsx/pptx/odt/ods/zip ortak
const OLE: Signature = { bytes: [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1] }; // eski Office

/** Uzanti -> kabul edilen imzalardan en az biri. Listede olmayan uzanti icerikten dogrulanmaz. */
const SIGNATURES: Record<string, Signature[]> = {
  png: [{ bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] }],
  jpg: [{ bytes: [0xff, 0xd8, 0xff] }],
  jpeg: [{ bytes: [0xff, 0xd8, 0xff] }],
  gif: [{ bytes: [0x47, 0x49, 0x46, 0x38] }],
  bmp: [{ bytes: [0x42, 0x4d] }],
  // RIFF....WEBP
  webp: [{ bytes: [0x52, 0x49, 0x46, 0x46, null, null, null, null, 0x57, 0x45, 0x42, 0x50] }],
  pdf: [{ bytes: [0x25, 0x50, 0x44, 0x46, 0x2d] }],
  zip: [ZIP],
  docx: [ZIP],
  xlsx: [ZIP],
  pptx: [ZIP],
  odt: [ZIP],
  ods: [ZIP],
  doc: [OLE],
  xls: [OLE],
  ppt: [OLE],
  "7z": [{ bytes: [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c] }],
};

/** Imzasi olmayan, duz metin beklenen turler. */
const TEXT_EXTENSIONS = new Set(["txt", "md", "csv", "log", "json", "eml"]);

function matches(head: Uint8Array, signature: Signature): boolean {
  const offset = signature.offset ?? 0;
  if (head.length < offset + signature.bytes.length) return false;
  return signature.bytes.every((byte, i) => byte === null || head[offset + i] === byte);
}

/**
 * Dosyanin ilk baytlari uzantiyla tutarli mi?
 * Kontrol edilemeyen (imzasi tanimsiz) uzantilar icin true doner — uzanti izin listesi
 * zaten cagirandan once uygulanmistir.
 */
export function matchesExtension(head: Uint8Array, ext: string): boolean {
  const signatures = SIGNATURES[ext];
  if (signatures) return signatures.some((signature) => matches(head, signature));

  if (TEXT_EXTENSIONS.has(ext)) {
    // Duz metinde NUL bayti bulunmaz; binary icerik boylece elenir.
    return !head.includes(0x00);
  }

  return true;
}

/** Imza kontrolu icin yeterli bas parca (en uzun imza 12 bayt; metin taramasi icin daha genis). */
export const SIGNATURE_HEAD_BYTES = 512;
