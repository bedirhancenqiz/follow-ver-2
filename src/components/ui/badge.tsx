// Semantik rozet tonları: başarı (green), uyarı (amber), hata/acil (red), bilgi (blue), nötr (zinc).
export type Tone = "zinc" | "green" | "red" | "amber" | "blue";

const TONE_CLASS: Record<Tone, string> = {
  red: "border border-[var(--color-error-border)] bg-[var(--color-error-bg)] text-[var(--color-error-text)]",
  amber:
    "border border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] text-[var(--color-warning-text)]",
  green:
    "border border-[var(--color-success-border)] bg-[var(--color-success-bg)] text-[var(--color-success-text)]",
  blue: "border border-[var(--color-info-border)] bg-[var(--color-info-bg)] text-[var(--color-info-text)]",
  zinc: "border border-[var(--color-border)] bg-[var(--color-neutral-100)] text-[var(--color-neutral-700)]",
};

export function Badge({ children, tone = "zinc" }: { children: React.ReactNode; tone?: Tone }) {
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold tracking-wide ${TONE_CLASS[tone]}`}
    >
      {children}
    </span>
  );
}
