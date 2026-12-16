import { prisma } from "@/lib/prisma";
import { sendMail, type MailMessage } from "@/lib/mail";
import type { MailTemplateKey } from "@/generated/prisma/client";
import { enhanceMailMessage } from "@/lib/mail/render-template";
import { APP_TIME_ZONE } from "@/lib/format";
import type { NotificationPreference } from "@/generated/prisma/client";

export const DEFAULT_NOTIFICATION_PREFERENCES = {
  emailOnAssigned: true,
  emailOnMentioned: true,
  emailOnStatusChanged: true,
  emailOnDueSoon: true,
  emailOnMessage: false,
  digestMode: "INSTANT" as const,
  digestHour: 9,
  timezone: APP_TIME_ZONE,
};

/**
 * Kaydi olmayan kullanici icin varsayilanlari doner; eksikse lazy olarak olusturur
 * (upsert race-safe'tir, iki istek ayni anda gelirse ikisi de ayni satiri gorur).
 */
export async function getPreferences(userId: string): Promise<NotificationPreference> {
  const existing = await prisma.notificationPreference.findUnique({ where: { userId } });
  if (existing) return existing;
  return prisma.notificationPreference.upsert({
    where: { userId },
    create: { userId, ...DEFAULT_NOTIFICATION_PREFERENCES },
    update: {},
  });
}

/** queueEmail'in tercih kontrolu yapabildigi olay tipleri (DUE_SOON ve TASK_OVERDUE ayni anahtari paylasir). */
export type EmailableType =
  "TASK_ASSIGNED" | "MENTIONED" | "TASK_STATUS_CHANGED" | "DUE_SOON" | "TASK_OVERDUE";

const TOGGLE_FIELD: Record<
  EmailableType,
  "emailOnAssigned" | "emailOnMentioned" | "emailOnStatusChanged" | "emailOnDueSoon"
> = {
  TASK_ASSIGNED: "emailOnAssigned",
  MENTIONED: "emailOnMentioned",
  TASK_STATUS_CHANGED: "emailOnStatusChanged",
  DUE_SOON: "emailOnDueSoon",
  TASK_OVERDUE: "emailOnDueSoon",
};

const TEMPLATE_KEY: Record<EmailableType, MailTemplateKey> = {
  TASK_ASSIGNED: "TASK_ASSIGNED",
  MENTIONED: "MENTIONED",
  TASK_STATUS_CHANGED: "TASK_STATUS_CHANGED",
  DUE_SOON: "DUE_REMINDER",
  TASK_OVERDUE: "DUE_REMINDER",
};

/** Gunluk ozette bir satir olarak gorunecek minimum bilgi. */
export type DigestItem = { title: string; link: string; taskRef?: string | null };

/**
 * Tum e-posta tetikleyicilerinin tek giris noktasi. Tercihi kontrol eder:
 * ilgili tur kapaliysa hic gondermez, INSTANT ise hemen gonderir (buildMail sadece
 * bu durumda cagrilir), DAILY ise PendingDigestItem'a yazar. Uygulama ici bildirim
 * (createNotifications) bundan bagimsizdir, her zaman yazilir.
 */
export async function queueEmail(
  userId: string,
  type: EmailableType,
  item: DigestItem,
  buildMail: () => MailMessage | Promise<MailMessage>,
  templateVars?: Record<string, string>,
  templateKey?: MailTemplateKey,
): Promise<void> {
  const prefs = await getPreferences(userId);
  if (!prefs[TOGGLE_FIELD[type]]) return;
  if (prefs.digestMode === "OFF") return;

  if (prefs.digestMode === "INSTANT") {
    const built = await buildMail();
    const msg = templateVars
      ? await enhanceMailMessage(templateKey ?? TEMPLATE_KEY[type], built, templateVars)
      : built;
    await sendMail(msg);
    return;
  }

  await prisma.pendingDigestItem.create({
    data: {
      userId,
      type,
      title: item.title,
      link: item.link,
      taskRef: item.taskRef ?? null,
    },
  });
}
