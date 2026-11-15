import { z } from "zod";

/** Tek e-postada en fazla bu kadar gorev ve alici (spam / yanlis secim siniri). */
export const TASK_EMAIL_MAX_TASKS = 50;
export const TASK_EMAIL_MAX_RECIPIENTS = 20;

/** Manuel gonderim dugmesinin ve action'in SMTP yokken gosterdigi metin. */
export const SMTP_NOT_CONFIGURED =
  "SMTP yapılandırılmamış; e-posta gönderilemez. Yöneticinize bildirin.";

/** "a@x.com, b@y.com" veya satir satir yazilan serbest adresler. */
const freeAddressesSchema = z
  .string()
  .max(2000, "Adres listesi çok uzun.")
  .transform((raw) => [
    ...new Set(
      raw
        .split(/[\s,;]+/)
        .map((v) => v.trim().toLowerCase())
        .filter(Boolean),
    ),
  ])
  .pipe(z.array(z.email("Geçersiz e-posta adresi.")));

const base = {
  memberIds: z.array(z.string().min(1)).max(TASK_EMAIL_MAX_RECIPIENTS),
  addresses: freeAddressesSchema,
  note: z
    .string()
    .max(2000, "Not en fazla 2000 karakter olabilir.")
    .transform((v) => v.trim()),
};

export const emailTaskSchema = z.object({ taskId: z.string().min(1), ...base });

export const emailTasksSchema = z.object({
  projectId: z.string().min(1),
  taskIds: z
    .array(z.string().min(1))
    .min(1, "En az bir görev seçin.")
    .max(
      TASK_EMAIL_MAX_TASKS,
      `Tek seferde en fazla ${TASK_EMAIL_MAX_TASKS} görev gönderilebilir.`,
    ),
  ...base,
});
