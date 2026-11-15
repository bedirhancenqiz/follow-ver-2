/**
 * Birim rozeti: dolgulu ve bastaki kare isaretle cizilir; renk yoneticinin sectigi birim
 * rengidir.
 */
export function TeamChip({
  name,
  color,
  size = "sm",
}: {
  name: string;
  color: string;
  size?: "sm" | "md";
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 font-semibold text-[var(--color-text)] ${
        size === "md" ? "px-2.5 py-1 text-sm" : "px-2 py-0.5 text-xs"
      }`}
      style={{ backgroundColor: `color-mix(in srgb, ${color} 18%, transparent)` }}
      title={`Birim: ${name}`}
    >
      <span className="h-2 w-2 shrink-0" style={{ backgroundColor: color }} />
      {name}
    </span>
  );
}
