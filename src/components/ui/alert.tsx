export function Alert({
  kind,
  children,
}: {
  kind: "error" | "success";
  children: React.ReactNode;
}) {
  const cls =
    kind === "error"
      ? "border-[var(--color-accent)] text-[var(--color-accent-700)] bg-[var(--color-accent-100)]"
      : "border-[var(--color-divider)] text-[var(--color-text)] bg-[var(--color-surface)]";
  return (
    <p role={kind === "error" ? "alert" : "status"} className={`border px-3 py-2 text-sm ${cls}`}>
      {children}
    </p>
  );
}
