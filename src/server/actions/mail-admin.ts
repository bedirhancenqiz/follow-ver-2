"use server";

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/dal";
import { invalidateMailConfigCache, refreshMailConfiguredFlag, sendMail } from "@/lib/mail";
import { layout, escapeHtml } from "@/lib/mail/templates";
import {
  mailSettingsSchema,
  mailTemplateSchema,
  testMailSchema,
} from "@/lib/validation/mail-admin";
import { prisma } from "@/lib/prisma";
import { sealSecret } from "@/lib/secret-box";
import { logActivity } from "@/server/activity";
import type { MailTemplateKey } from "@/generated/prisma/client";

export type MailAdminState = { ok?: boolean; error?: string; message?: string };

export async function saveMailSettingsAction(
  _prev: MailAdminState,
  formData: FormData,
): Promise<MailAdminState> {
  const admin = await requireSuperAdmin();
  const parsed = mailSettingsSchema.safeParse({
    useEnvFallback: formData.get("useEnvFallback") === "on",
    smtpHost: String(formData.get("smtpHost") ?? "").trim() || undefined,
    smtpPort: formData.get("smtpPort"),
    smtpSecure: formData.get("smtpSecure") === "on",
    smtpUser: String(formData.get("smtpUser") ?? "").trim() || undefined,
    smtpPassword: String(formData.get("smtpPassword") ?? "").trim() || undefined,
    smtpFrom: String(formData.get("smtpFrom") ?? "").trim() || undefined,
    allowedDomains: String(formData.get("allowedDomains") ?? "").trim() || undefined,
    brandName: String(formData.get("brandName") ?? "Follow").trim(),
    accentColor: String(formData.get("accentColor") ?? "#d92d20").trim(),
    footerText: String(formData.get("footerText") ?? "").trim() || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Geçersiz alanlar" };

  const data = parsed.data;
  const existing = await prisma.mailSettings.findUnique({ where: { id: "default" } });
  await prisma.mailSettings.upsert({
    where: { id: "default" },
    create: {
      id: "default",
      ...data,
      smtpPassword: data.smtpPassword ? sealSecret(data.smtpPassword) : null,
    },
    update: {
      ...data,
      smtpPassword: data.smtpPassword ? sealSecret(data.smtpPassword) : existing?.smtpPassword,
    },
  });
  await logActivity({
    actorId: admin.id,
    action: "MAIL_SETTINGS_UPDATED",
    meta: { subject: data.smtpHost ?? "SMTP" },
  });

  invalidateMailConfigCache();
  await refreshMailConfiguredFlag();
  revalidatePath("/admin/system/mail");
  return { ok: true, message: "SMTP ayarları kaydedildi." };
}

export async function sendTestMailAction(
  _prev: MailAdminState,
  formData: FormData,
): Promise<MailAdminState> {
  await requireSuperAdmin();
  const parsed = testMailSchema.safeParse({ to: String(formData.get("to") ?? "").trim() });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Geçersiz adres" };

  const configured = await refreshMailConfiguredFlag();
  if (!configured) {
    return { error: "SMTP yapılandırılmamış. Sunucu bilgilerini kaydedin veya .env kullanın." };
  }

  const result = await sendMail({
    to: parsed.data.to,
    subject: "Follow — test e-postası",
    text: "SMTP bağlantınız çalışıyor. Bu bir test mesajıdır.",
    html: layout(
      "SMTP testi başarılı",
      `<p>Merhaba,</p><p>Bu mesaj <b>Follow</b> üzerinden gönderilen bir test e-postasıdır.</p><p>${escapeHtml(new Date().toLocaleString("tr-TR"))}</p>`,
    ),
  });

  if (!result.sent) return { error: result.reason ?? "Gönderim başarısız" };
  return { ok: true, message: `Test e-postası gönderildi: ${parsed.data.to}` };
}

export async function saveMailTemplateAction(
  _prev: MailAdminState,
  formData: FormData,
): Promise<MailAdminState> {
  await requireSuperAdmin();
  const parsed = mailTemplateSchema.safeParse({
    key: String(formData.get("key") ?? ""),
    enabled: formData.get("enabled") === "on",
    subjectTemplate: String(formData.get("subjectTemplate") ?? "").trim(),
    introHtml: String(formData.get("introHtml") ?? "").trim() || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Geçersiz şablon" };

  await prisma.mailTemplate.upsert({
    where: { key: parsed.data.key as MailTemplateKey },
    create: parsed.data,
    update: {
      enabled: parsed.data.enabled,
      subjectTemplate: parsed.data.subjectTemplate,
      introHtml: parsed.data.introHtml ?? null,
    },
  });

  revalidatePath("/admin/system/mail/templates");
  return { ok: true, message: "Şablon kaydedildi." };
}
