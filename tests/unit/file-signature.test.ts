import { describe, expect, it } from "vitest";
import { matchesExtension } from "@/server/file-signature";

/** Güvenlik kontrol listesi: dosya tipi doğrulama (magic bytes). */

const bytes = (...values: number[]) => new Uint8Array(values);
const text = (value: string) => new TextEncoder().encode(value);

const PNG = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00);
const JPEG = bytes(0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10);
const GIF = bytes(0x47, 0x49, 0x46, 0x38, 0x39, 0x61);
const PDF = bytes(0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37);
const ZIP = bytes(0x50, 0x4b, 0x03, 0x04, 0x14, 0x00);
const WEBP = bytes(0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50);
const OLE = bytes(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1);

describe("doğru içerik kabul edilir", () => {
  it.each([
    ["png", PNG],
    ["jpg", JPEG],
    ["jpeg", JPEG],
    ["gif", GIF],
    ["pdf", PDF],
    ["zip", ZIP],
    ["docx", ZIP],
    ["xlsx", ZIP],
    ["pptx", ZIP],
    ["webp", WEBP],
    ["doc", OLE],
    ["xls", OLE],
  ])("%s", (ext, head) => {
    expect(matchesExtension(head, ext)).toBe(true);
  });

  it("düz metin türleri NUL içermediği sürece kabul edilir", () => {
    expect(matchesExtension(text("merhaba dünya"), "txt")).toBe(true);
    expect(matchesExtension(text("a,b,c\n1,2,3"), "csv")).toBe(true);
    expect(matchesExtension(text('{"x":1}'), "json")).toBe(true);
  });
});

describe("uzantısı değiştirilmiş dosya reddedilir", () => {
  it("HTML içerik .png olarak yüklenemez (saklı XSS/phishing denemesi)", () => {
    expect(matchesExtension(text("<html><script>alert(1)</script>"), "png")).toBe(false);
  });

  it("ELF çalıştırılabilir .pdf olarak yüklenemez", () => {
    expect(matchesExtension(bytes(0x7f, 0x45, 0x4c, 0x46, 0x02, 0x01), "pdf")).toBe(false);
  });

  it("Windows PE .jpg olarak yüklenemez", () => {
    expect(matchesExtension(bytes(0x4d, 0x5a, 0x90, 0x00), "jpg")).toBe(false);
  });

  it("binary içerik .txt olarak yüklenemez (NUL baytı)", () => {
    expect(matchesExtension(bytes(0x00, 0x01, 0x02, 0x03), "txt")).toBe(false);
  });

  it("script dosyası .csv olarak yüklenemez ise de metin olduğu için geçer", () => {
    // Bilinçli sınır: metin türlerinde imza yok. İçerik metin olduğu sürece kabul edilir;
    // güvenlik, servis edilirken content-type'ın tablodan gelmesi + nosniff ile sağlanır.
    expect(matchesExtension(text("#!/bin/sh\nrm -rf /"), "csv")).toBe(true);
  });

  it("PNG imzası bozuksa reddedilir (tek bayt oynatılmış)", () => {
    const broken = bytes(0x89, 0x50, 0x4e, 0x48, 0x0d, 0x0a, 0x1a, 0x0a);
    expect(matchesExtension(broken, "png")).toBe(false);
  });

  it("RIFF ama WEBP değilse reddedilir (ör. WAV)", () => {
    const wav = bytes(0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x41, 0x56, 0x45);
    expect(matchesExtension(wav, "webp")).toBe(false);
  });

  it("boş dosya imza gerektiren türde reddedilir", () => {
    expect(matchesExtension(bytes(), "png")).toBe(false);
  });
});
