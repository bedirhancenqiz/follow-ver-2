import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "danger" | "ghost";

const styles: Record<Variant, string> = {
  primary:
    "bg-[var(--color-accent)] text-[var(--color-bg)] hover:bg-[var(--color-accent-600)] active:bg-[var(--color-accent-700)]",
  secondary:
    "border border-[var(--color-divider)] bg-transparent text-[var(--color-text)] hover:bg-[color-mix(in_srgb,var(--color-text)_7%,transparent)]",
  danger:
    "border border-[var(--color-accent)] bg-transparent text-[var(--color-accent)] hover:bg-[var(--color-accent-100)]",
  ghost:
    "text-[var(--color-accent)] hover:bg-[color-mix(in_srgb,var(--color-accent)_10%,transparent)]",
};

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" }) {
  const sizeCls = size === "sm" ? "px-2.5 py-1 text-xs" : "px-3.5 py-2 text-sm";
  return (
    <button
      className={`font-heading inline-flex items-center justify-center gap-1.5 rounded-lg font-extrabold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${sizeCls} ${styles[variant]} ${className}`}
      {...props}
    />
  );
}
