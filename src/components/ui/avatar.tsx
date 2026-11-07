function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase("tr-TR") ?? "")
    .join("");
}

export function Avatar({
  name,
  src,
  size = 32,
}: {
  name: string;
  src?: string | null;
  size?: number;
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
        className="shrink-0 rounded-full border border-zinc-200 object-cover"
      />
    );
  }
  return (
    <span
      aria-hidden
      style={{ ...style, fontSize: Math.round(size * 0.38) }}
      className="flex shrink-0 items-center justify-center rounded-full bg-zinc-200 font-medium text-zinc-600"
    >
      {initials(name)}
    </span>
  );
}
