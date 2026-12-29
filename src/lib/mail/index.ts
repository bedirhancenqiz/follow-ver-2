import { log } from "@/lib/log";
import { MAIL_SEND_RULE, checkRateLimit } from "@/server/rate-limit";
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
  const value = address.trim().toLowerCase();
  // Tek @, tırnak/yorum/boşluk yok: "user@izinli"@baska gibi adresler reddedilir.
  if (!/^[^\s@<>()"]+@[a-z0-9.-]+\.[a-z0-9.-]+$/.test(value)) return false;
  const domain = value.slice(value.lastIndexOf("@") + 1).replace(/\.$/, "");
  if (!domain || domain.includes("..")) return false;
  return domains.some((allowed) => {
    const rule = allowed.trim().toLowerCase().replace(/^@/, "").replace(/\.$/, "");
    return rule.length > 0 && (domain === rule || domain.endsWith(`.${rule}`));
  });
}

export async function mailAllowedDomains(): Promise<string[]> {
  return (await resolveMailConfig()).allowedDomains;
}

export function appUrl(path = ""): string {
  const base = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  return `${base}${path}`;
}

export async function sendMail(msg: MailMessage): Promise<MailResult> {
  const recipient = msg.to.trim().toLowerCase();
  const perRecipient = checkRateLimit(`mail:to:${recipient}`, MAIL_SEND_RULE);
  const global = checkRateLimit("mail:global", { limit: 200, windowMs: 60 * 60_000 });
  if (!perRecipient.ok || !global.ok) {
    log.warn("e-posta hız sınırı", { to: recipient });
    return { sent: false, reason: "E-posta gönderim sınırına ulaşıldı" };
  }

  const cfg = await resolveMailConfig();
  configuredFlag = cfg.configured;

  if (!cfg.transporter) {
    // Govde yazilmaz: davet ve sifirlama baglantilari log'a dusmesin.
    log.warn("SMTP yapılandırılmamış, e-posta gönderilmedi", {
      to: msg.to,
      subject: msg.subject,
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
