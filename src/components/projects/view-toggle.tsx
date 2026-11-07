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
    <div className="inline-flex rounded-md border border-zinc-300 bg-white p-0.5">
      {OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => select(option.value)}
          aria-pressed={option.value === view}
          className={`rounded px-2.5 py-1 text-xs font-medium ${
            option.value === view ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-zinc-100"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
