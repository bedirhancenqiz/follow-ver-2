import type { Metadata } from "next";
import Link from "next/link";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Şifremi unuttum — Follow" };

export default function ForgotPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4">
      <div className="w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-semibold text-zinc-900">Şifremi unuttum</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Hesabınızın e-posta adresini girin; şifre belirleme bağlantısı gönderelim.
        </p>
        <ForgotForm />
        <p className="mt-4 text-xs text-zinc-500">
          E-posta gelmezse yöneticiniz /admin/users ekranından size yeni bir şifre atayabilir.
        </p>
        <Link href="/login" className="mt-6 inline-block text-sm text-zinc-900 underline">
          Giriş sayfasına dön
        </Link>
      </div>
    </main>
  );
}
