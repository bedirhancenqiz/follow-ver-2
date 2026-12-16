import Link from "next/link";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[var(--color-bg)] px-4 text-[var(--color-text)]">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-32 left-1/2 h-72 w-[28rem] -translate-x-1/2 rounded-full bg-[var(--color-accent)] opacity-[0.07] blur-3xl"
      />
      <div className="relative w-full max-w-md rounded-2xl border border-[var(--color-divider)] bg-[color-mix(in_srgb,var(--color-surface)_92%,var(--color-bg))] p-8 shadow-[var(--shadow-lg)]">
        <Link href="/login" className="mb-6 flex flex-col gap-0.5">
          <span className="font-heading text-xl font-extrabold tracking-tight">Follow</span>
          <span className="text-[11px] tracking-[0.1em] text-[var(--color-accent)] uppercase">
            İş takip sistemi
          </span>
        </Link>
        {children}
      </div>
    </main>
  );
}
