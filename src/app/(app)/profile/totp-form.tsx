export function TotpForm({ enabled }: { enabled: boolean }) {
  return (
    <p className="mt-4 text-sm">
      {enabled
        ? "İki aşamalı doğrulama zorunludur ve bu hesapta açıktır. Girişte Google Authenticator kodu istenir. Telefonunuzu kaybettiyseniz yöneticiniz kaydı sıfırlayabilir."
        : "İki aşamalı doğrulama henüz kurulmamış. Kurulum tamamlanmadan uygulamaya girilemez."}
    </p>
  );
}
