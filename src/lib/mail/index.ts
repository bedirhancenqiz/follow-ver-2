import { log } from "@/lib/log";
import { resolveMailConfig } from "./config";
import type { MailMessage, MailResult } from "./types";

export type { MailMessage, MailResult } from "./types";
export { invalidateMailConfigCache, resolveMailConfig } from "./config";

let configuredFlag: boolean | undefined;

/** Sunucu bileşenlerinde hızlı kontrol (önbellek veya .env). */
export function isMailConfigured(): boolean {
  if (configuredFlag !== undefined) return configuredFlag;
  return Boolean(process.env.SMTP_HOST?.trim());
}

export async function refreshMailConfiguredFlag(): Promise<boolean> {
  const cfg = await resolveMailConfig();
  configuredFlag = cfg.configured;
  return configuredFlag;
}

export function isAllowedRecipient(address: string, domains: string[]): boolean {
  if (domains.length === 0) return true;
  const domain = address.split("@").pop()?.toLowerCase() ?? "";
  return domains.some((allowed) => domain === allowed || domain.endsWith(`.${allowed}`));
}

export async function mailAllowedDomains(): Promise<string[]> {
  return (await resolveMailConfig()).allowedDomains;
}

export function appUrl(path = ""): string {
  const base = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  return `${base}${path}`;
}

export async function sendMail(msg: MailMessage): Promise<MailResult> {
  const cfg = await resolveMailConfig();
  configuredFlag = cfg.configured;

  if (!cfg.transporter) {
    log.warn("SMTP yapılandırılmamış, e-posta gönderilmedi", {
      to: msg.to,
      subject: msg.subject,
      body: msg.text,
    });
    return { sent: false, reason: "SMTP yapılandırılmamış" };
  }
  try {
    await cfg.transporter.sendMail({
      from: cfg.from,
      to: msg.to,
      subject: msg.subject,
      text: msg.text,
      html: msg.html,
    });
    return { sent: true };
  } catch (err) {
    log.error("e-posta gönderilemedi", { to: msg.to, subject: msg.subject, err });
    return { sent: false, reason: err instanceof Error ? err.message : "bilinmeyen hata" };
  }
}
