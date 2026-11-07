// Tasarım dilinde yalnızca nötr ve vurgu (kırmızı) rengi var — bkz. SPEC.md §3.
// Eski "tone" adları (blue/green/zinc...) korunur (çağıranlar değişmesin diye),
// ama hepsi üç tag sınıfından birine eşlenir: outline (alarm), accent (öne çıkan), neutral (diğer).
export type Tone = "zinc" | "green" | "red" | "amber" | "blue";

const TONE_CLASS: Record<Tone, string> = {
  red: "border border-[var(--color-accent)] text-[var(--color-accent)]",
  amber: "bg-[var(--color-accent-100)] text-[var(--color-accent-800)]",
  zinc: "bg-[var(--color-neutral-100)] text-[var(--color-neutral-800)]",
  green: "bg-[var(--color-neutral-100)] text-[var(--color-neutral-800)]",
  blue: "bg-[var(--color-neutral-100)] text-[var(--color-neutral-800)]",
};

export function Badge({ children, tone = "zinc" }: { children: React.ReactNode; tone?: Tone }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 text-[11px] tracking-wide ${TONE_CLASS[tone]}`}
    >
      {children}
    </span>
  );
}
