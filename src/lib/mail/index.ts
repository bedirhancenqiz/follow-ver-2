import nodemailer, { type Transporter } from "nodemailer";
import { log } from "@/lib/log";

export type MailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

export type MailResult = { sent: boolean; reason?: string };

let transporter: Transporter | null | undefined;

function getTransporter(): Transporter | null {
  if (transporter !== undefined) return transporter;
  const host = process.env.SMTP_HOST?.trim();
  if (!host) {
    transporter = null;
    return null;
  }
  const port = Number.parseInt(process.env.SMTP_PORT ?? "587", 10);
  const user = process.env.SMTP_USER?.trim();
  transporter = nodemailer.createTransport({
    host,
    port,
    secure: process.env.SMTP_SECURE === "true",
    auth: user ? { user, pass: process.env.SMTP_PASSWORD ?? "" } : undefined,
  });
  return transporter;
}

/** SMTP yapilandirilmis mi? (Manuel gonderim dugmesi buna gore "SMTP yapılandırılmamış" der.) */
export function isMailConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST?.trim());
}

/**
 * Serbest adrese gonderimde izinli alan adlari (MAIL_ALLOWED_DOMAINS, virgulle ayrilmis).
 * Bos ise kisit yoktur. On-prem kurulumda sirket disina gorev icerigi gonderilmesini engeller.
 */
export function mailAllowedDomains(): string[] {
  return (process.env.MAIL_ALLOWED_DOMAINS ?? "")
    .split(",")
    .map((d) => d.trim().toLowerCase().replace(/^@/, ""))
    .filter(Boolean);
}

export function isAllowedRecipient(address: string, domains = mailAllowedDomains()): boolean {
  if (domains.length === 0) return true;
  const domain = address.split("@").pop()?.toLowerCase() ?? "";
  return domains.some((allowed) => domain === allowed || domain.endsWith(`.${allowed}`));
}

export function appUrl(path = ""): string {
  const base = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
  return `${base}${path}`;
}

/**
 * SMTP_HOST tanimli degilse e-posta gonderilmez, icerik loglanir (gelistirme / SMTP hazir degil).
 * Gonderim hatasi asla istegi patlatmaz; sonuc dondurulur, cagiran karar verir.
 */
export async function sendMail(msg: MailMessage): Promise<MailResult> {
  const t = getTransporter();
  if (!t) {
    // SMTP yoksa gelistirmede davet / sifre sifirlama linki bu ciktidan alinir.
    log.warn("SMTP yapılandırılmamış, e-posta gönderilmedi", {
      to: msg.to,
      subject: msg.subject,
      body: msg.text,
    });
    return { sent: false, reason: "SMTP_HOST tanımlı değil" };
  }
  try {
    await t.sendMail({
      from: process.env.SMTP_FROM ?? "Follow <follow@localhost>",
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
