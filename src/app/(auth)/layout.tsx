import Link from "next/link";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[var(--color-bg)] px-4 text-[var(--color-text)]">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-36 left-1/2 h-80 w-[30rem] -translate-x-1/2 rounded-full bg-[var(--color-primary)] opacity-[0.09] blur-3xl"
      />
      <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] shadow-[var(--shadow-lg)]">
        <div className="h-1.5 w-full bg-gradient-to-r from-[var(--color-primary)] via-[var(--color-accent)] to-[var(--color-primary-hover)]" />
        <div className="p-8">
          <Link href="/login" className="mb-6 flex items-center gap-3">
            <span
              aria-hidden
              className="font-heading flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary)] text-base font-extrabold text-white shadow-sm"
            >
              F
            </span>
            <span className="flex flex-col leading-tight">
              <span className="font-heading text-xl font-extrabold tracking-tight">Follow</span>
              <span className="text-[11px] font-semibold tracking-[0.12em] text-[var(--color-primary)] uppercase">
                İş takip sistemi
              </span>
            </span>
          </Link>
          {children}
        </div>
      </div>
    </main>
  );
}
