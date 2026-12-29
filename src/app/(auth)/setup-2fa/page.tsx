import type { Metadata } from "next";
import QRCode from "qrcode";
import { requireTotpEnrollment } from "@/lib/dal";
import { ensureTotpEnrollment } from "@/server/actions/totp";
import { SetupTotpForm } from "./setup-form";

export const metadata: Metadata = { title: "Google Authenticator — Follow" };

export default async function SetupTotpPage() {
  await requireTotpEnrollment();
  const enrollment = await ensureTotpEnrollment();
  const qr = await QRCode.toDataURL(enrollment.uri, {
    margin: 1,
    width: 220,
    errorCorrectionLevel: "M",
  });

  return (
    <>
      <h1 className="font-heading text-lg font-extrabold">Google Authenticator kaydı</h1>
      <p className="text-muted mt-2 text-sm">
        İlk girişte iki aşamalı doğrulama zorunludur. QR kodu okutmadan uygulamaya geçilemez.
      </p>
      <ol className="mt-4 list-decimal space-y-1 pl-5 text-sm">
        <li>Telefonunuza Google Authenticator uygulamasını yükleyin.</li>
        <li>Uygulamada QR kod tara seçeneğiyle aşağıdaki kodu okutun.</li>
        <li>Uygulamada görünen 6 haneli kodu girin.</li>
      </ol>
      <div className="mt-5 flex justify-center">
        {/* QR yerelde üretilir; on-prem kurulumda dış servis kullanılmaz. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={qr}
          alt="Google Authenticator QR kodu"
          width={220}
          height={220}
          data-totp-secret={enrollment.secret}
        />
      </div>
      <p className="text-muted mt-4 text-sm">
        QR okunamazsa anahtarı elle girin:{" "}
        <code className="font-semibold text-[var(--color-text)] select-all">
          {enrollment.secret}
        </code>
      </p>
      <SetupTotpForm />
      <p className="mt-4 text-sm">
        <a href="/logout" className="text-[var(--color-accent)] hover:underline">
          Çıkış yap
        </a>
      </p>
    </>
  );
}
