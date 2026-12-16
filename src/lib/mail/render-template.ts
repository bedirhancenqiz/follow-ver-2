import type { MailTemplateKey } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { DEFAULT_MAIL_TEMPLATES } from "@/lib/mail/default-templates";
import type { MailMessage } from "@/lib/mail/types";

export function interpolate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => vars[key] ?? "");
}

export async function loadTemplate(key: MailTemplateKey) {
  const row = await prisma.mailTemplate.findUnique({ where: { key } });
  const defaults = DEFAULT_MAIL_TEMPLATES[key];
  return {
    enabled: row?.enabled ?? true,
    subjectTemplate: row?.subjectTemplate ?? defaults.subjectTemplate,
    introHtml: row?.introHtml ?? defaults.introHtml,
  };
}

/** Panelden kaydedilen konu ve giris metnini varsayilan mesaja uygular. */
export async function enhanceMailMessage(
  key: MailTemplateKey,
  message: MailMessage,
  vars: Record<string, string>,
): Promise<MailMessage> {
  const tpl = await loadTemplate(key);
  if (!tpl.enabled) return message;

  const subject = interpolate(tpl.subjectTemplate, vars).trim();
  let html = message.html;
  if (html && tpl.introHtml?.trim()) {
    const intro = interpolate(tpl.introHtml, vars);
    html = html.replace(/<h2[^>]*>[\s\S]*?<\/h2>/, (head) => `${head}\n${intro}`);
  }

  return {
    ...message,
    subject: subject || message.subject,
    html,
  };
}
