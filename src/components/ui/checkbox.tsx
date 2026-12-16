import type { InputHTMLAttributes } from "react";

/** Onay kutusu + isteğe bağlı etiket (liste satırı seçimi için de kullanılır). */
export function Checkbox({
  label,
  className = "",
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label?: React.ReactNode }) {
  const input = (
    <input
      type="checkbox"
      className={`h-4 w-4 shrink-0 rounded accent-[var(--color-primary)] ${className}`}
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
export const SELECTED_ROW_CLASS = "bg-[var(--color-accent-50)]";
