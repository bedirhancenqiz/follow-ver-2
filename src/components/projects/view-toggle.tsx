"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { VIEW_COOKIE, VIEW_COOKIE_MAX_AGE, type ProjectView } from "@/lib/view-preference";

/** Tercihi cookie'ye yazar (bilesen govdesi disinda: React derleyicisi DOM yazimini burada bekler). */
function rememberView(view: ProjectView) {
  document.cookie = `${VIEW_COOKIE}=${view}; path=/; max-age=${VIEW_COOKIE_MAX_AGE}; samesite=lax`;
}

const OPTIONS: { value: ProjectView; label: string }[] = [
  { value: "list", label: "Liste" },
  { value: "board", label: "Pano" },
];

export function ViewToggle({ view }: { view: ProjectView }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();

  function select(next: ProjectView) {
    if (next === view) return;
    rememberView(next);
    const params = new URLSearchParams(searchParams.toString());
    params.set("view", next);
    startTransition(() => router.push(`${pathname}?${params.toString()}`, { scroll: false }));
  }

  return (
    <div className="seg inline-flex rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-0.5 shadow-xs">
      {OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => select(option.value)}
          aria-pressed={option.value === view}
          className={`cursor-pointer rounded-md px-3 py-1.5 text-[13px] font-semibold transition-colors ${
            option.value === view
              ? "bg-[var(--color-primary)] text-white shadow-xs"
              : "text-muted hover:text-[var(--color-text)]"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
