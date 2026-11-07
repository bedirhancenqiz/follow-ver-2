import type { Metadata } from "next";
import Link from "next/link";
import { getValidResetToken } from "@/server/actions/password-reset";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Yeni şifre — Follow" };

export default async function ResetPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const target = await getValidResetToken(token);

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4">
      <div className="w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-semibold text-zinc-900">Yeni şifre belirle</h1>
        {target ? (
          <>
            <p className="mt-1 text-sm text-zinc-500">
              <span className="font-medium text-zinc-800">{target.email}</span> hesabı için yeni bir
              şifre girin.
            </p>
            <ResetForm token={token} />
          </>
        ) : (
          <>
            <p className="mt-3 text-sm text-red-700">
              Bu bağlantı geçersiz, kullanılmış veya süresi dolmuş.
            </p>
            <Link href="/forgot" className="mt-6 inline-block text-sm text-zinc-900 underline">
              Yeni bağlantı iste
            </Link>
          </>
        )}
      </div>
    </main>
  );
}
