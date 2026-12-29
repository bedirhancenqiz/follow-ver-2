import type { Metadata } from "next";
import Link from "next/link";
import { requireSuperAdmin } from "@/lib/dal";
import { refreshMailConfiguredFlag } from "@/lib/mail";
import { MailSettingsForm } from "@/components/admin/mail-settings-form";
import { PageHeader } from "@/components/ui/page-header";
import { getMailSettingsRow } from "@/server/queries/mail-admin";

export const metadata: Metadata = { title: "E-posta ayarları — Follow" };

export default async function MailSettingsPage() {
  await requireSuperAdmin();
  const row = await getMailSettingsRow();
  const configured = await refreshMailConfiguredFlag();

  return (
    <>
      <PageHeader
        title="E-posta ve SMTP"
        description="Sunucu ayarları yalnızca süper yöneticiler tarafından değiştirilebilir."
        actions={
          <Link
            href="/admin/system/mail/templates"
            className="text-sm font-semibold text-[var(--color-accent)] hover:underline"
          >
            Şablonları düzenle →
          </Link>
        }
      />
      <MailSettingsForm
        configured={configured}
        initial={{
          useEnvFallback: row.useEnvFallback,
          smtpHost: row.smtpHost ?? "",
          smtpPort: row.smtpPort,
          smtpSecure: row.smtpSecure,
          smtpUser: row.smtpUser ?? "",
          smtpPasswordSet: row.smtpPasswordSet,
          smtpFrom: row.smtpFrom ?? "",
          allowedDomains: row.allowedDomains ?? "",
          brandName: row.brandName,
          accentColor: row.accentColor,
          footerText: row.footerText ?? "",
        }}
      />
    </>
  );
}
