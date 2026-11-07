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
  { value: "board", label: "Kanban" },
];

export function ViewToggle({ view }: { view: ProjectView }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();

  function select(next: ProjectView) {
    if (next === view) return;
    // Tercih cookie'de saklanir: sonraki ziyarette sunucu dogru gorunumu basar.
    rememberView(next);
    const params = new URLSearchParams(searchParams.toString());
    params.set("view", next);
    startTransition(() => router.push(`${pathname}?${params.toString()}`, { scroll: false }));
  }

  return (
    <div className="seg inline-flex border border-[var(--color-divider)]">
      {OPTIONS.map((option, index) => (
        <button
          key={option.value}
          type="button"
          onClick={() => select(option.value)}
          aria-pressed={option.value === view}
          className={`px-3 py-1.5 text-[13px] ${index > 0 ? "border-l border-[var(--color-divider)]" : ""} ${
            option.value === view
              ? "bg-[var(--color-accent)] text-[var(--color-bg)]"
              : "hover:bg-[color-mix(in_srgb,var(--color-text)_7%,transparent)]"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
