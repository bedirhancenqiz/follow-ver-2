"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { PRIORITY_LABELS, PRIORITY_ORDER } from "@/lib/labels";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { FilterPopover } from "./filter-popover";
import { TeamSelect } from "./task-filter-bar";

/** Filtre cubugu: Ara gorunur; Proje, Atanan, Oncelik "Filtrele" panelinde; Filtreleri temizle. */
export function WorkspaceFilterBar({
  projects,
  members,
  teams,
}: {
  projects: { id: string; key: string; name: string }[];
  members: { id: string; name: string }[];
  teams: { id: string; name: string }[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  function update(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    const query = params.toString();
    startTransition(() =>
      router.push(query ? `${pathname}?${query}` : pathname, { scroll: false }),
    );
  }

  const get = (key: string) => searchParams.get(key) ?? "";
  const activeCount = ["project", "assignee", "team", "priority"].filter((key) => get(key)).length;
  const hasFilters = activeCount > 0 || get("q") !== "";

  return (
    <div
      className={`flex flex-wrap items-end gap-3 border-y border-[var(--color-divider)] py-3 ${pending ? "opacity-60" : ""}`}
    >
      <Field label="Ara" className="min-w-[200px] flex-1">
        <SearchInput value={get("q")} onChange={(value) => update("q", value)} />
      </Field>

      <FilterPopover count={activeCount}>
        <Field label="Proje">
          <Select value={get("project")} onChange={(e) => update("project", e.target.value)}>
            <option value="">Tüm projeler</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Atanan">
          <Select value={get("assignee")} onChange={(e) => update("assignee", e.target.value)}>
            <option value="">Herkes</option>
            <option value="me">Bana atanan</option>
            <option value="none">Atanmamış</option>
            {members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Birim">
          <TeamSelect
            teams={teams}
            value={get("team")}
            onChange={(value) => update("team", value)}
          />
        </Field>

        <Field label="Öncelik">
          <Select value={get("priority")} onChange={(e) => update("priority", e.target.value)}>
            <option value="">Tümü</option>
            {PRIORITY_ORDER.map((priority) => (
              <option key={priority} value={priority}>
                {PRIORITY_LABELS[priority]}
              </option>
            ))}
          </Select>
        </Field>
      </FilterPopover>

      {hasFilters && (
        <Button
          type="button"
          variant="secondary"
          onClick={() => startTransition(() => router.push(pathname, { scroll: false }))}
        >
          Filtreleri temizle
        </Button>
      )}
    </div>
  );
}

function SearchInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [draft, setDraft] = useState(value);
  // Disaridan (filtreleri temizle, geri tusu) gelen deger degisimi render sirasinda yakalanir
  // (bkz. CLAUDE.md "bilinmesi gereken tuzaklar" — task-board.tsx ile ayni desen).
  const [trackedValue, setTrackedValue] = useState(value);
  if (value !== trackedValue) {
    setTrackedValue(value);
    setDraft(value);
  }

  useEffect(() => {
    if (draft === value) return;
    const timer = setTimeout(() => onChange(draft), 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- yalnizca draft degisince calismali
  }, [draft]);

  return (
    <Input
      type="search"
      placeholder="Görev adı veya kod…"
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
    />
  );
}

function Field({
  label,
  children,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`field flex flex-col gap-1.5 ${className}`}>
      <span className="text-xs text-[color-mix(in_srgb,var(--color-text)_70%,transparent)]">
        {label}
      </span>
      {children}
    </label>
  );
}
