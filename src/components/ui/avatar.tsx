import { initials } from "@/lib/format";

const VARIANT_CLASS = {
  ink: "bg-[var(--color-primary)] text-white",
  soft: "bg-[var(--color-primary-light)] text-[var(--color-primary)]",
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
        className="shrink-0 rounded-full border border-[var(--color-border)] object-cover"
      />
    );
  }
  return (
    <span
      aria-hidden
      style={{ ...style, fontSize: Math.round(size * 0.38) }}
      className={`font-heading flex shrink-0 items-center justify-center rounded-full font-extrabold ${VARIANT_CLASS[variant]}`}
    >
      {initials(name)}
    </span>
  );
}
