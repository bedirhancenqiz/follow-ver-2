"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { notificationPreferencesSchema } from "@/lib/validation/notification-preferences";

export type NotificationPreferencesValues = {
  emailOnAssigned: boolean;
  emailOnMentioned: boolean;
  emailOnStatusChanged: boolean;
  emailOnDueSoon: boolean;
  emailOnMessage: boolean;
  digestMode: "INSTANT" | "DAILY" | "OFF";
  digestHour: number;
};

export type NotificationPreferencesState = {
  ok?: boolean;
  message?: string;
  error?: string;
  stamp?: number;
  values?: NotificationPreferencesValues;
};

const SETTINGS_PATH = "/settings/notifications";

export async function updateNotificationPreferencesAction(
  _prev: NotificationPreferencesState,
  formData: FormData,
): Promise<NotificationPreferencesState> {
  const user = await requireUser();
  const raw = {
    emailOnAssigned: formData.get("emailOnAssigned") === "on",
    emailOnMentioned: formData.get("emailOnMentioned") === "on",
    emailOnStatusChanged: formData.get("emailOnStatusChanged") === "on",
    emailOnDueSoon: formData.get("emailOnDueSoon") === "on",
    emailOnMessage: formData.get("emailOnMessage") === "on",
    digestMode: formData.get("digestMode"),
    digestHour: formData.get("digestHour"),
  };
  const parsed = notificationPreferencesSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Geçersiz bilgiler." };
  }

  await prisma.notificationPreference.upsert({
    where: { userId: user.id },
    create: { userId: user.id, ...parsed.data },
    update: { ...parsed.data },
  });

  revalidatePath(SETTINGS_PATH);
  return {
    ok: true,
    message: "Bildirim tercihleri kaydedildi.",
    stamp: Date.now(),
    values: parsed.data,
  };
}
