-- Super admin rolu
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'SUPER_ADMIN';

CREATE TYPE "MailTemplateKey" AS ENUM (
  'TASK_ASSIGNED',
  'TASK_CREATED',
  'TASK_STATUS_CHANGED',
  'DUE_REMINDER',
  'MENTIONED',
  'INVITATION',
  'PASSWORD_RESET',
  'ACCOUNT_CREATED',
  'TASK_FORWARD',
  'DIGEST'
);

CREATE TABLE "mail_settings" (
  "id" TEXT NOT NULL DEFAULT 'default',
  "useEnvFallback" BOOLEAN NOT NULL DEFAULT true,
  "smtpHost" TEXT,
  "smtpPort" INTEGER NOT NULL DEFAULT 587,
  "smtpSecure" BOOLEAN NOT NULL DEFAULT false,
  "smtpUser" TEXT,
  "smtpPassword" TEXT,
  "smtpFrom" TEXT,
  "allowedDomains" TEXT,
  "brandName" TEXT NOT NULL DEFAULT 'Follow',
  "accentColor" TEXT NOT NULL DEFAULT '#d92d20',
  "footerText" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "mail_settings_pkey" PRIMARY KEY ("id")
);

INSERT INTO "mail_settings" ("id") VALUES ('default') ON CONFLICT DO NOTHING;

CREATE TABLE "mail_templates" (
  "key" "MailTemplateKey" NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "subjectTemplate" TEXT NOT NULL,
  "introHtml" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "mail_templates_pkey" PRIMARY KEY ("key")
);