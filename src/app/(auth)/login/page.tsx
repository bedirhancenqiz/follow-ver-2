import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Giriş — Follow" };

const NOTICES: Record<string, { kind: "error" | "success"; text: string }> = {
  disabled: { kind: "error", text: "Hesabınız pasife alındı. Yöneticinizle görüşün." },
  session: {
    kind: "error",
    text: "Oturumunuz sonlandırıldı (şifre değişmiş olabilir). Yeniden giriş yapın.",
  },
  password: { kind: "success", text: "Şifreniz güncellendi. Yeni şifrenizle giriş yapın." },
  reset: { kind: "success", text: "Şifreniz güncellendi. Yeni şifrenizle giriş yapabilirsiniz." },
  "2fa": {
    kind: "success",
    text: "Google Authenticator kaydı tamamlandı. Şifreniz ve doğrulama kodunuzla giriş yapın.",
  },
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
    <>
      <p className="text-muted text-sm">
        Ekip hesabınızla giriş yapın. Şifreden sonra doğrulama kodu istenir; ilk girişte Google
        Authenticator kaydı zorunludur.
      </p>
      {notice && (
        <div className="mt-4">
          <Alert kind={notice.kind}>{notice.text}</Alert>
        </div>
      )}
      <LoginForm />
      <Link
        href="/forgot"
        className="mt-4 inline-block text-sm text-[var(--color-accent)] hover:underline"
      >
        Şifremi unuttum
      </Link>
    </>
  );
}
