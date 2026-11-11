/**
 * Sayfa başlığı (SPEC.md §5): vurgu renkli küçük üst satır + 40px başlık, altında 2px çizgi.
 * Sağdaki `actions` (düğmeler) dar ekranda başlığın altına iner.
 */
export function PageHeader({
  kicker,
  title,
  description,
  actions,
}: {
  kicker?: React.ReactNode;
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-[var(--color-divider)] pb-4">
      <div className="min-w-0">
        {kicker && (
          <div className="text-[11px] tracking-[0.1em] text-[var(--color-accent)] uppercase">
            {kicker}
          </div>
        )}
        <h1 className="font-heading text-[40px] leading-none font-extrabold">{title}</h1>
        {description && <p className="text-muted mt-2 text-sm">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

/** Sayfa içi bölüm: başlık + isteğe bağlı sayı, altında 2px çizgi (SPEC.md §2 bölüm ayırıcısı). */
export function Section({
  title,
  count,
  actions,
  children,
  className = "",
}: {
  title: string;
  count?: number;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`flex flex-col gap-3 ${className}`}>
      <div className="flex items-end justify-between gap-3 border-b-2 border-[var(--color-divider)] pb-2">
        <h2 className="font-heading text-lg font-extrabold">
          {title}
          {count !== undefined && (
            <span className="text-muted ml-2 text-sm font-normal">({count})</span>
          )}
        </h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

/** Tablo başlık satırı ve hücre sınıfları (Raporlar tablosuyla aynı dil). */
export const TABLE_HEAD_ROW =
  "border-b-2 border-[var(--color-divider)] text-left text-[11px] tracking-[0.08em] uppercase";
export const TABLE_TH = "px-2 py-2 font-normal";
export const TABLE_ROW = "border-b border-[var(--color-divider)]";
export const TABLE_TD = "px-2 py-2.5";
