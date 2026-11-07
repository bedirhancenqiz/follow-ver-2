import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Giriş — Follow" };

const NOTICES: Record<string, { kind: "error" | "success"; text: string }> = {
  disabled: { kind: "error", text: "Hesabınız pasife alındı. Yöneticinizle görüşün." },
  reset: { kind: "success", text: "Şifreniz güncellendi. Yeni şifrenizle giriş yapabilirsiniz." },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const { error, ok } = await searchParams;
  const key = error ?? ok;
  const notice = key ? NOTICES[key] : undefined;

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4">
      <div className="w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-semibold text-zinc-900">Follow</h1>
        <p className="mt-1 text-sm text-zinc-500">Ekip hesabınızla giriş yapın.</p>
        {notice && (
          <div className="mt-4">
            <Alert kind={notice.kind}>{notice.text}</Alert>
          </div>
        )}
        <LoginForm />
        <Link
          href="/forgot"
          className="mt-4 inline-block text-sm text-zinc-600 underline hover:text-zinc-900"
        >
          Şifremi unuttum
        </Link>
      </div>
    </main>
  );
}
