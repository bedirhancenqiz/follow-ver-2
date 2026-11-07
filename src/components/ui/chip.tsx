/** Çoklu seçim rozeti: alıcı/etiket listelerinde "x" ile kaldırılabilir (SPEC.md tag-outline). */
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
    <span className="inline-flex items-center gap-1.5 border border-[var(--color-accent)] py-1 pr-1 pl-2.5 text-xs text-[var(--color-accent)]">
      {children}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={removeLabel}
          className="flex h-4 w-4 items-center justify-center hover:bg-[var(--color-accent-100)]"
        >
          ×
        </button>
      )}
    </span>
  );
}
