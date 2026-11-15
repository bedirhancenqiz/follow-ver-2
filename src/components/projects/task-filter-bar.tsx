"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { STATUS_LABELS, STATUS_ORDER } from "@/lib/labels";
import { TASK_SORTS } from "@/lib/task-filters";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { FilterPopover } from "./filter-popover";

export function TaskFilterBar({
  members,
  teams,
}: {
  members: { id: string; name: string }[];
  teams: { id: string; name: string }[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  // Filtreler URL query'sinde tutulur: baglanti paylasilabilir, geri tusu calisir.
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
  // Arama gorunur kaldigi icin sayiya girmez; "Filtrele" dugmesi yalnizca paneldekileri sayar.
  const activeCount = ["status", "assignee", "team", "from", "to"].filter((key) => get(key)).length;
  const hasFilters = activeCount > 0 || get("q") !== "";

  return (
    <div
      className={`flex flex-wrap items-end gap-3 border-y border-[var(--color-divider)] py-3 ${pending ? "opacity-60" : ""}`}
    >
      <Field label="Ara" className="min-w-[200px] flex-1">
        <SearchInput value={get("q")} onChange={(value) => update("q", value)} />
      </Field>

      <FilterPopover count={activeCount}>
        <Field label="Durum">
          <Select value={get("status")} onChange={(e) => update("status", e.target.value)}>
            <option value="">Tümü</option>
            {STATUS_ORDER.map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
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

        <Field label="Bitiş (başlangıç)">
          <Input type="date" value={get("from")} onChange={(e) => update("from", e.target.value)} />
        </Field>

        <Field label="Bitiş (son)">
          <Input type="date" value={get("to")} onChange={(e) => update("to", e.target.value)} />
        </Field>
      </FilterPopover>

      <Field label="Sıralama">
        <Select
          value={searchParams.get("sort") ?? "updated"}
          onChange={(e) => update("sort", e.target.value === "updated" ? "" : e.target.value)}
        >
          {TASK_SORTS.map((sort) => (
            <option key={sort.value} value={sort.value}>
              {sort.label}
            </option>
          ))}
        </Select>
      </Field>

      {hasFilters && (
        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            const params = new URLSearchParams();
            const sort = searchParams.get("sort");
            if (sort) params.set("sort", sort);
            const query = params.toString();
            startTransition(() =>
              router.push(query ? `${pathname}?${query}` : pathname, { scroll: false }),
            );
          }}
        >
          Filtreleri temizle
        </Button>
      )}
    </div>
  );
}

/** URL'ye her tus vurusunda degil, 300ms sessizlikten sonra yazar. */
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

/** Birim filtresi: proje ve projeler-arasi gorev listeleri ortak kullanir. */
export function TeamSelect({
  teams,
  value,
  onChange,
}: {
  teams: { id: string; name: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Tümü</option>
      <option value="mine">Birimlerim</option>
      <option value="none">Birimsiz</option>
      {teams.map((team) => (
        <option key={team.id} value={team.id}>
          {team.name}
        </option>
      ))}
    </Select>
  );
}
