import { Button } from "./button";

export type BulkAction = {
  label: string;
  onClick: () => void;
  variant?: "primary" | "secondary" | "danger";
};

/** Çoklu satır seçiminde ekranın altında sabit kalan eylem çubuğu. */
export function BulkActionBar({
  count,
  actions,
  onClear,
}: {
  count: number;
  actions: BulkAction[];
  onClear: () => void;
}) {
  if (count === 0) return null;

  return (
    <div className="fixed bottom-6 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 border border-[var(--color-divider)] bg-[var(--color-bg)] px-4 py-3 shadow-[var(--shadow-lg)]">
      <span className="text-sm font-semibold">{count} seçili</span>
      {actions.map((action) => (
        <Button
          key={action.label}
          type="button"
          variant={action.variant ?? "secondary"}
          size="sm"
          onClick={action.onClick}
        >
          {action.label}
        </Button>
      ))}
      <button type="button" onClick={onClear} className="text-muted text-xs hover:underline">
        Temizle
      </button>
    </div>
  );
}
