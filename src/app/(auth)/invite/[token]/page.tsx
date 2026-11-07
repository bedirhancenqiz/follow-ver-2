import type { Metadata } from "next";
import Link from "next/link";
import { getPendingInvitation } from "@/server/actions/invitation";
import { AcceptInvitationForm } from "./accept-form";

export const metadata: Metadata = { title: "Davet — Follow" };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const inv = await getPendingInvitation(token);

  return (
    <>
      {inv ? (
        <>
          <p className="text-muted text-sm">
            <span className="font-semibold text-[var(--color-text)]">{inv.email}</span> için hesap
            oluşturun.
          </p>
          <AcceptInvitationForm token={token} />
        </>
      ) : (
        <>
          <p className="mt-3 text-sm text-[var(--color-accent)]">
            Bu davet geçersiz, kullanılmış veya süresi dolmuş.
          </p>
          <p className="text-muted mt-2 text-sm">Yöneticinizden yeni bir davet isteyin.</p>
          <Link
            href="/login"
            className="mt-6 inline-block text-sm text-[var(--color-accent)] hover:underline"
          >
            Giriş sayfasına dön
          </Link>
        </>
      )}
    </>
  );
}
