export function Alert({
  kind,
  children,
}: {
  kind: "error" | "success";
  children: React.ReactNode;
}) {
  const cls =
    kind === "error"
      ? "border-[var(--color-error-border)] bg-[var(--color-error-bg)] text-[var(--color-error-text)]"
      : "border-[var(--color-success-border)] bg-[var(--color-success-bg)] text-[var(--color-success-text)]";
  return (
    <p
      role={kind === "error" ? "alert" : "status"}
      className={`rounded-lg border px-3.5 py-2.5 text-sm font-medium ${cls}`}
    >
      {children}
    </p>
  );
}
