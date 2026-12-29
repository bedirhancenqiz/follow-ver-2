import { cache } from "react";
import type { MailTemplateKey } from "@/generated/prisma/client";
import { DEFAULT_MAIL_TEMPLATES } from "@/lib/mail/default-templates";
import { prisma } from "@/lib/prisma";

export const getMailSettingsRow = cache(async () => {
  const row =
    (await prisma.mailSettings.findUnique({
      where: { id: "default" },
      select: {
        useEnvFallback: true,
        smtpHost: true,
        smtpPort: true,
        smtpSecure: true,
        smtpUser: true,
        smtpFrom: true,
        allowedDomains: true,
        brandName: true,
        accentColor: true,
        footerText: true,
        smtpPassword: true,
      },
    })) ?? (await prisma.mailSettings.create({ data: { id: "default" } }));
  const { smtpPassword, ...safe } = row;
  return { ...safe, smtpPasswordSet: Boolean(smtpPassword) };
});

export async function listMailTemplates() {
  const rows = await prisma.mailTemplate.findMany();
  const map = new Map(rows.map((r) => [r.key, r]));
  return (Object.keys(DEFAULT_MAIL_TEMPLATES) as MailTemplateKey[]).map((key) => {
    const row = map.get(key);
    const defaults = DEFAULT_MAIL_TEMPLATES[key];
    return {
      key,
      enabled: row?.enabled ?? true,
      subjectTemplate: row?.subjectTemplate ?? defaults.subjectTemplate,
      introHtml: row?.introHtml ?? defaults.introHtml,
      customized: Boolean(row),
    };
  });
}
