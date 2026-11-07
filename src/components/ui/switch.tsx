"use client";

/** Açık/kapalı anahtar (ör. bildirim tercihleri). Köşesiz, accent renginde. */
export function Switch({
  checked,
  onChange,
  label,
  disabled,
  name,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
  /** Verilirse, native form gonderimi icin gizli bir checkbox (value="on") eslik eder. */
  name?: string;
}) {
  return (
    <span className="inline-flex">
      {name && <input type="checkbox" name={name} checked={checked} readOnly className="hidden" />}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative h-5 w-9 shrink-0 border border-[var(--color-divider)] transition-colors disabled:opacity-45 ${
          checked ? "bg-[var(--color-accent)]" : "bg-[var(--color-surface)]"
        }`}
      >
        <span
          className={`absolute top-0.5 h-3.5 w-3.5 bg-[var(--color-bg)] transition-transform ${
            checked ? "translate-x-[18px]" : "translate-x-0.5"
          }`}
        />
      </button>
    </span>
  );
}
