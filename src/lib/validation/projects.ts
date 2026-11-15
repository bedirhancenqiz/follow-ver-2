import { z } from "zod";

export const projectKeySchema = z
  .string()
  .transform((v) => v.trim().toUpperCase())
  .refine(
    (v) => /^[A-Z][A-Z0-9]{1,9}$/.test(v),
    "Proje kodu 2-10 karakter olmalı, harfle başlamalı (ör. SAT).",
  );

export const projectNameSchema = z
  .string()
  .trim()
  .min(2, "Proje adı en az 2 karakter olmalı.")
  .max(80, "Proje adı en fazla 80 karakter olabilir.");

export const projectDescriptionSchema = z
  .string()
  .max(2000, "Açıklama en fazla 2000 karakter olabilir.")
  .transform((v) => (v.trim() ? v.trim() : null));

/** Vade hatirlatmasinin vadeden kac gun once gidecegi; 0 = gonderilmez. */
export const DUE_REMINDER_OPTIONS = [0, 1, 2, 3, 5, 7, 14] as const;
export const DUE_REMINDER_MAX_DAYS = 14;

export function dueReminderLabel(days: number): string {
  if (days === 0) return "Gönderme";
  return `Vadeden ${days} gün önce`;
}

/** Form alani bos gelirse (eski istemci) varsayilan 1 gun. */
export const dueReminderDaysSchema = z
  .string()
  .transform((v) => (v.trim() === "" ? 1 : Number(v)))
  .refine(
    (v) => (DUE_REMINDER_OPTIONS as readonly number[]).includes(v),
    "Geçersiz hatırlatma süresi.",
  );

export const projectRoleSchema = z.enum(["OWNER", "MEMBER"]);

export const createProjectSchema = z.object({
  key: projectKeySchema,
  name: projectNameSchema,
  description: projectDescriptionSchema,
  dueReminderDays: dueReminderDaysSchema,
});

export const updateProjectSchema = z.object({
  projectId: z.string().min(1),
  name: projectNameSchema,
  description: projectDescriptionSchema,
  dueReminderDays: dueReminderDaysSchema,
});

export const projectMemberSchema = z.object({
  projectId: z.string().min(1),
  userId: z.string().min(1, "Kullanıcı seçin."),
  role: projectRoleSchema,
});
