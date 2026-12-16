import type { Metadata } from "next";
import Link from "next/link";
import { requireSuperAdmin } from "@/lib/dal";
import { MailTemplatesEditor } from "@/components/admin/mail-templates-editor";
import { PageHeader } from "@/components/ui/page-header";
import { listMailTemplates } from "@/server/queries/mail-admin";

export const metadata: Metadata = { title: "E-posta şablonları — Follow" };

export default async function MailTemplatesPage() {
  await requireSuperAdmin();
  const templates = await listMailTemplates();

  return (
    <>
      <PageHeader
        title="E-posta şablonları"
        description="Görev, hatırlatma ve davet mesajlarının konu ve giriş metinleri."
        actions={
          <Link
            href="/admin/system/mail"
            className="text-sm font-semibold text-[var(--color-accent)] hover:underline"
          >
            ← SMTP ayarları
          </Link>
        }
      />
      <MailTemplatesEditor templates={templates} />
    </>
  );
}
