import { z } from "zod";
import type { MailTemplateKey } from "@/generated/prisma/client";

export const mailSettingsSchema = z.object({
  useEnvFallback: z.boolean(),
  smtpHost: z.string().max(255).optional(),
  smtpPort: z.coerce.number().int().min(1).max(65535),
  smtpSecure: z.boolean(),
  smtpUser: z.string().max(255).optional(),
  smtpPassword: z.string().max(500).optional(),
  smtpFrom: z.string().max(255).optional(),
  allowedDomains: z.string().max(500).optional(),
  brandName: z.string().min(1).max(80),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Geçerli bir renk kodu girin (#RRGGBB)"),
  footerText: z.string().max(500).optional(),
});

export const mailTemplateSchema = z.object({
  key: z.string() as z.ZodType<MailTemplateKey>,
  enabled: z.boolean(),
  subjectTemplate: z.string().min(1).max(300),
  introHtml: z.string().max(4000).optional(),
});

export const testMailSchema = z.object({
  to: z.string().email("Geçerli bir e-posta adresi girin"),
});
