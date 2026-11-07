import { prisma } from "@/lib/prisma";
import { sendMail } from "@/lib/mail";
import { digestMail, type DigestSection } from "@/lib/mail/templates";
import { calendarDay, localHour, APP_TIME_ZONE } from "@/lib/format";
import type { NotificationType } from "@/generated/prisma/client";

const SECTION_KEY: Partial<
  Record<NotificationType, "assigned" | "mentioned" | "statusChanged" | "due">
> = {
  TASK_ASSIGNED: "assigned",
  MENTIONED: "mentioned",
  TASK_STATUS_CHANGED: "statusChanged",
  DUE_SOON: "due",
  TASK_OVERDUE: "due",
};

const SECTION_ORDER = ["assigned", "mentioned", "statusChanged", "due"] as const;

const SECTION_LABELS: Record<(typeof SECTION_ORDER)[number], string> = {
  assigned: "Bana atananlar",
  mentioned: "Etiketlendiğiniz yerler",
  statusChanged: "Durum değişiklikleri",
  due: "Yaklaşan/gecikmiş görevler",
};

/**
 * Ayni gun icinde ikinci kez gonderilmesini engeller (due-reminders.ts'teki claim() ile ayni
 * yaklasim): takvim gunu zaten isaretliyse 0 satir guncellenir, iki surec ayni kullaniciyi
 * ayni gun icinde ikinci kez isleyemez.
 */
async function claim(userId: string, today: Date): Promise<boolean> {
  const { count } = await prisma.notificationPreference.updateMany({
    where: {
      userId,
      OR: [{ lastDigestSentFor: null }, { lastDigestSentFor: { not: today } }],
    },
    data: { lastDigestSentFor: today },
  });
  return count === 1;
}

/**
 * Bir tur: digestMode=DAILY olan ve ozet saati gelmis, o gun icin henuz gonderilmemis her
 * kullanici icin bekleyen kalemleri bolumler halinde tek e-postada gonderir. Bos ozet
 * gonderilmez (kalem yoksa o kullanici bu turda atlanir, kalemler biriktikce sonraki
 * turlarda denenir). Zamanlayici bunu periyodik cagirir; tekrar cagrilmasi guvenlidir.
 */
export async function runDailyDigest(now = new Date()): Promise<{ sent: number }> {
  const prefs = await prisma.notificationPreference.findMany({
    where: { digestMode: "DAILY" },
    select: {
      userId: true,
      digestHour: true,
      timezone: true,
      lastDigestSentFor: true,
      user: { select: { email: true, name: true, isActive: true } },
    },
  });

  let sent = 0;
  for (const pref of prefs) {
    if (!pref.user.isActive) continue;
    const timeZone = pref.timezone || APP_TIME_ZONE;
    if (localHour(now, timeZone) < pref.digestHour) continue;

    const today = calendarDay(now, timeZone);
    if (pref.lastDigestSentFor?.getTime() === today.getTime()) continue;

    const items = await prisma.pendingDigestItem.findMany({
      where: { userId: pref.userId },
      orderBy: { createdAt: "asc" },
    });
    if (items.length === 0) continue;

    if (!(await claim(pref.userId, today))) continue; // baska bir tur zaten gonderdi

    const grouped = new Map<(typeof SECTION_ORDER)[number], { title: string; link: string }[]>();
    for (const item of items) {
      const key = SECTION_KEY[item.type];
      if (!key) continue;
      const list = grouped.get(key) ?? [];
      list.push({ title: item.title, link: item.link });
      grouped.set(key, list);
    }
    const sections: DigestSection[] = SECTION_ORDER.map((key) => ({
      label: SECTION_LABELS[key],
      items: grouped.get(key) ?? [],
    }));

    await sendMail(digestMail({ to: pref.user.email, name: pref.user.name, sections }));
    await prisma.pendingDigestItem.deleteMany({
      where: { id: { in: items.map((item) => item.id) } },
    });
    sent += 1;
  }
  return { sent };
}
