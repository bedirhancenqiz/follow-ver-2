import type { InputHTMLAttributes } from "react";

/** Köşesiz onay kutusu + isteğe bağlı etiket (liste satırı seçimi için de kullanılır). */
export function Checkbox({
  label,
  className = "",
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label?: React.ReactNode }) {
  const input = (
    <input
      type="checkbox"
      className={`h-4 w-4 shrink-0 accent-[var(--color-accent)] ${className}`}
      {...props}
    />
  );
  if (!label) return input;
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm">
      {input}
      {label}
    </label>
  );
}

/** Seçili liste/tablo satırını vurgulayan arkaplan sınıfı. */
export const SELECTED_ROW_CLASS = "bg-[color-mix(in_srgb,var(--color-accent)_8%,transparent)]";
