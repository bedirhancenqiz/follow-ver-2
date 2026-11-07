import type { Metadata } from "next";
import Link from "next/link";
import { getPendingInvitation } from "@/server/actions/invitation";
import { AcceptInvitationForm } from "./accept-form";

export const metadata: Metadata = { title: "Davet — Follow" };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const inv = await getPendingInvitation(token);

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4">
      <div className="w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-semibold text-zinc-900">Follow</h1>
        {inv ? (
          <>
            <p className="mt-1 text-sm text-zinc-500">
              <span className="font-medium text-zinc-800">{inv.email}</span> için hesap oluşturun.
            </p>
            <AcceptInvitationForm token={token} />
          </>
        ) : (
          <>
            <p className="mt-3 text-sm text-red-700">
              Bu davet geçersiz, kullanılmış veya süresi dolmuş.
            </p>
            <p className="mt-2 text-sm text-zinc-600">Yöneticinizden yeni bir davet isteyin.</p>
            <Link href="/login" className="mt-6 inline-block text-sm text-zinc-900 underline">
              Giriş sayfasına dön
            </Link>
          </>
        )}
      </div>
    </main>
  );
}
