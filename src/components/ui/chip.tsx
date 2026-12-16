/** Çoklu seçim rozeti: alıcı/etiket listelerinde "x" ile kaldırılabilir. */
export function Chip({
  children,
  onRemove,
  removeLabel = "Kaldır",
}: {
  children: React.ReactNode;
  onRemove?: () => void;
  removeLabel?: string;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--color-accent-200)] bg-[var(--color-primary-light)] py-1 pr-1.5 pl-2.5 text-xs font-semibold text-[var(--color-primary)]">
      {children}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={removeLabel}
          className="flex h-4 w-4 items-center justify-center rounded-sm hover:bg-[var(--color-accent-200)]"
        >
          ×
        </button>
      )}
    </span>
  );
}
