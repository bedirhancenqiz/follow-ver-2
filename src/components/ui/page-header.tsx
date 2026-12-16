/**
 * Sayfa başlığı: kurumsal kırmızı üst etiket + başlık, altında ince ayırıcı.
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
    <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-border)] pb-5">
      <div className="min-w-0">
        {kicker && (
          <div className="mb-1 text-[11px] font-bold tracking-[0.12em] text-[var(--color-primary)] uppercase">
            {kicker}
          </div>
        )}
        <h1 className="font-heading text-3xl leading-tight font-extrabold tracking-tight min-[901px]:text-[34px]">
          {title}
        </h1>
        {description && <p className="text-muted mt-1.5 text-sm">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

/** Sayfa içi bölüm: beyaz kart yüzeyi, hafif gri/kırmızı tonlu kenarlık ve başlık. */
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
    <section
      className={`flex flex-col gap-4 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)] ${className}`}
    >
      <div className="flex items-end justify-between gap-3 border-b border-[var(--color-border)] pb-3">
        <h2 className="font-heading text-base font-extrabold">
          {title}
          {count !== undefined && (
            <span className="text-muted ml-2 rounded-md bg-[var(--color-neutral-100)] px-2 py-0.5 text-xs font-semibold">
              {count}
            </span>
          )}
        </h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

/** Tablo başlık satırı ve hücre sınıfları. */
export const TABLE_HEAD_ROW =
  "border-b border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-left text-[11px] font-semibold tracking-[0.06em] text-[var(--color-text-secondary)] uppercase";
export const TABLE_TH = "px-3 py-2.5 font-semibold";
export const TABLE_ROW =
  "border-b border-[var(--color-border)] transition-colors last:border-b-0 hover:bg-[var(--color-accent-50)]/40";
export const TABLE_TD = "px-3 py-3";
