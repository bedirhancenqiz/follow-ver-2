"use client";

/** Açık/kapalı anahtar (ör. bildirim tercihleri). */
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
        className={`relative h-5 w-9 shrink-0 cursor-pointer rounded-full border transition-colors disabled:opacity-45 ${
          checked
            ? "border-[var(--color-primary)] bg-[var(--color-primary)]"
            : "border-[var(--color-border)] bg-[var(--color-neutral-200)]"
        }`}
      >
        <span
          className={`absolute top-0.5 h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
            checked ? "translate-x-[18px]" : "translate-x-0.5"
          }`}
        />
      </button>
    </span>
  );
}
