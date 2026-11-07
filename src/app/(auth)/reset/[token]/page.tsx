import type { Metadata } from "next";
import Link from "next/link";
import { getValidResetToken } from "@/server/actions/password-reset";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Yeni şifre — Follow" };

export default async function ResetPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const target = await getValidResetToken(token);

  return (
    <>
      <h1 className="font-heading text-2xl font-extrabold">Yeni şifre belirle</h1>
      {target ? (
        <>
          <p className="text-muted mt-1 text-sm">
            <span className="font-semibold text-[var(--color-text)]">{target.email}</span> hesabı
            için yeni bir şifre girin.
          </p>
          <ResetForm token={token} />
        </>
      ) : (
        <>
          <p className="mt-3 text-sm text-[var(--color-accent)]">
            Bu bağlantı geçersiz, kullanılmış veya süresi dolmuş.
          </p>
          <Link
            href="/forgot"
            className="mt-6 inline-block text-sm text-[var(--color-accent)] hover:underline"
          >
            Yeni bağlantı iste
          </Link>
        </>
      )}
    </>
  );
}
