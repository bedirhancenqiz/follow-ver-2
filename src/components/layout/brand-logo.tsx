/** Uygulama logosu: kırmızı kare üzerindeki beyaz işaret. */
export function BrandLogo({ size = 32 }: { size?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/logo.png" alt="" width={size} height={size} aria-hidden className="shrink-0" />
  );
}
