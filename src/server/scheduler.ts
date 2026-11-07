import { log } from "@/lib/log";
import { APP_TIME_ZONE, localHour } from "@/lib/format";
import { runDueReminders } from "@/server/due-reminders";
import { runDailyDigest } from "@/server/notification-digest";

/**
 * Uygulama ici zamanlanmis isler (tek Node sureci varsayimi). Harici cron kutuphanesi yerine
 * kisa aralikli bir zamanlayici yeter: isler idempotent, ne zaman calisirsa calissin ayni
 * vade icin tek gonderim olur (bkz. due-reminders.ts).
 */
const TICK_MS = 15 * 60 * 1000;

const globalForScheduler = globalThis as unknown as { followScheduler?: NodeJS.Timeout };

function reminderHour(): number {
  const hour = Number.parseInt(process.env.DUE_REMINDER_HOUR ?? "8", 10);
  return Number.isInteger(hour) && hour >= 0 && hour <= 23 ? hour : 8;
}

async function tick(): Promise<void> {
  const now = new Date();
  // Hatirlatmalar mesai basinda gider; gece calisan tur bekler.
  if (localHour(now, APP_TIME_ZONE) >= reminderHour()) {
    try {
      const result = await runDueReminders(now);
      if (result.dueSoon > 0 || result.overdue > 0)
        log.info("vade hatırlatmaları gönderildi", result);
    } catch (err) {
      log.error("vade hatırlatma turu başarısız", { err });
    }
  }

  // Gunluk ozet: her kullanicinin kendi sectigi saat, due-reminders'tan bagimsiz calisir.
  try {
    const result = await runDailyDigest(now);
    if (result.sent > 0) log.info("günlük bildirim özeti gönderildi", result);
  } catch (err) {
    log.error("günlük özet turu başarısız", { err });
  }
}

export function startScheduler(): void {
  if (process.env.DUE_REMINDERS === "off") {
    log.info("vade hatırlatmaları kapalı (DUE_REMINDERS=off)");
    return;
  }
  if (globalForScheduler.followScheduler) return;
  // Acilistan biraz sonra ilk tur (migration/DB hazir olsun), sonra periyodik.
  setTimeout(() => void tick(), 30_000).unref();
  globalForScheduler.followScheduler = setInterval(() => void tick(), TICK_MS);
  globalForScheduler.followScheduler.unref();
  log.info("zamanlayıcı başladı", {
    job: "due-reminders",
    hour: reminderHour(),
    timeZone: APP_TIME_ZONE,
  });
}
