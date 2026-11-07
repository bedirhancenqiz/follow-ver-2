function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase("tr-TR") ?? "")
    .join("");
}

const VARIANT_CLASS = {
  ink: "bg-[var(--color-text)] text-[var(--color-bg)]",
  soft: "bg-[var(--color-neutral-300)] text-[var(--color-neutral-900)]",
};

export function Avatar({
  name,
  src,
  size = 32,
  variant = "ink",
}: {
  name: string;
  src?: string | null;
  size?: number;
  variant?: "ink" | "soft";
}) {
  const style = { width: size, height: size };
  if (src) {
    // next/image kullanilmaz: avatarlar oturum gerektiren bir route handler'dan gelir,
    // Next'in gorsel iyilestiricisi bu adrese cookie'siz istek atardi.
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={name}
        style={style}
        className="shrink-0 border border-[var(--color-divider)] object-cover"
      />
    );
  }
  return (
    <span
      aria-hidden
      style={{ ...style, fontSize: Math.round(size * 0.38) }}
      className={`font-heading flex shrink-0 items-center justify-center font-extrabold ${VARIANT_CLASS[variant]}`}
    >
      {initials(name)}
    </span>
  );
}
