const dateFmt = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeZone: "UTC" });
const dateTimeFmt = new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeStyle: "short" });

/** Bitis tarihleri saat tasimaz: UTC gece yarisinda saklanir, UTC olarak gosterilir. */
export function formatDueDate(date: Date): string {
  return dateFmt.format(date);
}

export function formatDateTime(date: Date): string {
  return dateTimeFmt.format(date);
}

/** "2026-09-05" -> UTC gece yarisi. Gecersizse null. */
export function parseDueDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** <input type="date"> icin deger. */
export function dueDateInputValue(date: Date | null | undefined): string {
  return date ? date.toISOString().slice(0, 10) : "";
}

export function todayUtc(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function isOverdue(dueDate: Date | null | undefined, done: boolean): boolean {
  if (!dueDate || done) return false;
  return dueDate.getTime() < todayUtc().getTime();
}

/** Dosya boyutu: 1.2 MB gibi. */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value.toFixed(value < 10 ? 1 : 0)} ${units[unit]}`;
}

/** Ekip Turkiye'de; "bugun", "yarin" ve zamanlanmis islerin saati bu saat dilimine gore. */
export const APP_TIME_ZONE = "Europe/Istanbul";

/**
 * Saat dilimindeki takvim gunu, bitis tarihleriyle ayni bicimde (UTC gece yarisi).
 * todayUtc()'den farki: Istanbul'da gece 00:30 iken UTC'de hala dun olabilir.
 */
export function calendarDay(now: Date, timeZone = APP_TIME_ZONE): Date {
  const ymd = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  return new Date(`${ymd}T00:00:00.000Z`);
}

/** Saat dilimindeki saat (0-23). */
export function localHour(now: Date, timeZone = APP_TIME_ZONE): number {
  const hour = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", hourCycle: "h23" })
    .format(now)
    .replace(/\D/g, "");
  return Number.parseInt(hour, 10);
}
