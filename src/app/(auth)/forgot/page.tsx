import type { Metadata } from "next";
import Link from "next/link";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Şifremi unuttum — Follow" };

export default function ForgotPage() {
  return (
    <>
      <h1 className="font-heading text-2xl font-extrabold">Şifremi unuttum</h1>
      <p className="text-muted mt-1 text-sm">
        Hesabınızın e-posta adresini girin; şifre belirleme bağlantısı gönderelim.
      </p>
      <ForgotForm />
      <p className="text-muted mt-4 text-xs">
        E-posta gelmezse yöneticiniz /admin/users ekranından size yeni bir şifre atayabilir.
      </p>
      <Link
        href="/login"
        className="mt-6 inline-block text-sm text-[var(--color-accent)] hover:underline"
      >
        Giriş sayfasına dön
      </Link>
    </>
  );
}
