import Link from "next/link";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--color-bg)] px-4 text-[var(--color-text)]">
      <div className="w-full max-w-sm border border-[var(--color-divider)] bg-[var(--color-surface)] p-8">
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
