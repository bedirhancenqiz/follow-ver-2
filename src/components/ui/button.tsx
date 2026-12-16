import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "danger" | "ghost";

const styles: Record<Variant, string> = {
  primary:
    "bg-[var(--color-primary)] text-white shadow-xs hover:bg-[var(--color-primary-hover)] active:bg-[var(--color-accent-800)]",
  secondary:
    "border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] hover:border-[var(--color-neutral-300)] hover:bg-[var(--color-neutral-100)]",
  danger:
    "border border-[var(--color-error-border)] bg-[var(--color-error-bg)] text-[var(--color-error-text)] hover:border-[var(--color-primary)] hover:bg-[var(--color-primary)] hover:text-white",
  ghost: "text-[var(--color-primary)] hover:bg-[var(--color-primary-light)]",
};

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" }) {
  const sizeCls = size === "sm" ? "px-2.5 py-1.5 text-xs" : "px-4 py-2 text-sm";
  return (
    <button
      className={`font-heading inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${sizeCls} ${styles[variant]} ${className}`}
      {...props}
    />
  );
}
