import type { Transporter } from "nodemailer";
import nodemailer from "nodemailer";
import { openSecret } from "@/lib/secret-box";
import { mailTokens as defaultTokens } from "./tokens";

export type MailTokens = {
  colorBg: string;
  colorSurface: string;
  colorText: string;
  colorTextMuted: string;
  colorDivider: string;
  colorAccent: string;
  colorAccent700: string;
  colorAccent100: string;
  fontFamily: string;
  radius: string;
};

export type ResolvedMailConfig = {
  configured: boolean;
  from: string;
  allowedDomains: string[];
  brandName: string;
  tokens: MailTokens;
  transporter: Transporter | null;
};

let cached: { at: number; value: ResolvedMailConfig } | null = null;
const CACHE_MS = 15_000;

function domainsFrom(raw: string | null | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((d) => d.trim().toLowerCase().replace(/^@/, ""))
    .filter(Boolean);
}

function envFallback(): Omit<ResolvedMailConfig, "configured"> & { host?: string } {
  const host = process.env.SMTP_HOST?.trim();
  if (!host) {
    return {
      from: process.env.SMTP_FROM ?? "Follow <follow@localhost>",
      allowedDomains: domainsFrom(process.env.MAIL_ALLOWED_DOMAINS),
      brandName: "Follow",
      tokens: defaultTokens,
      transporter: null,
    };
  }
  const port = Number.parseInt(process.env.SMTP_PORT ?? "587", 10);
  const user = process.env.SMTP_USER?.trim();
  return {
    host,
    from: process.env.SMTP_FROM ?? "Follow <follow@localhost>",
    allowedDomains: domainsFrom(process.env.MAIL_ALLOWED_DOMAINS),
    brandName: "Follow",
    tokens: defaultTokens,
    transporter: nodemailer.createTransport({
      host,
      port,
      secure: process.env.SMTP_SECURE === "true",
      auth: user ? { user, pass: process.env.SMTP_PASSWORD ?? "" } : undefined,
      disableFileAccess: true,
      disableUrlAccess: true,
    }),
  };
}

export function invalidateMailConfigCache() {
  cached = null;
}

export async function resolveMailConfig(): Promise<ResolvedMailConfig> {
  const now = Date.now();
  if (cached && now - cached.at < CACHE_MS) return cached.value;

  const { prisma } = await import("@/lib/prisma");
  const row =
    (await prisma.mailSettings.findUnique({ where: { id: "default" } })) ??
    (await prisma.mailSettings.create({ data: { id: "default" } }));
  const accent = row.accentColor?.trim() || defaultTokens.colorAccent;
  const tokens: MailTokens = {
    ...defaultTokens,
    colorAccent: accent,
    colorAccent700: accent,
  };

  let transporter: Transporter | null = null;
  let from = row.smtpFrom?.trim() || process.env.SMTP_FROM?.trim() || "Follow <follow@localhost>";
  let allowedDomains = domainsFrom(row.allowedDomains);
  const host = row.smtpHost?.trim();

  if (host) {
    const user = row.smtpUser?.trim();
    transporter = nodemailer.createTransport({
      host,
      port: row.smtpPort,
      secure: row.smtpSecure,
      auth: user ? { user, pass: openSecret(row.smtpPassword) } : undefined,
      disableFileAccess: true,
      disableUrlAccess: true,
    });
  } else if (row.useEnvFallback !== false) {
    const env = envFallback();
    transporter = env.transporter;
    if (!allowedDomains.length) allowedDomains = env.allowedDomains;
    if (!row.smtpFrom) from = env.from;
  }

  const value: ResolvedMailConfig = {
    configured: Boolean(transporter),
    from,
    allowedDomains,
    brandName: row.brandName?.trim() || "Follow",
    tokens,
    transporter,
  };
  cached = { at: now, value };
  return value;
}
