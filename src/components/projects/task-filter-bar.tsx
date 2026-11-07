"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { STATUS_LABELS, STATUS_ORDER } from "@/lib/labels";
import { TASK_SORTS } from "@/lib/task-filters";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";

const fieldClass = "h-9 py-1 text-xs";

export function TaskFilterBar({
  members,
  tags,
}: {
  members: { id: string; name: string }[];
  tags: { id: string; name: string }[];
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
  const hasFilters = ["status", "assignee", "tag", "from", "to"].some((key) => get(key));

  return (
    <div
      className={`flex flex-wrap items-end gap-3 rounded-xl border border-zinc-200 bg-white p-3 ${pending ? "opacity-60" : ""}`}
    >
      <Field label="Durum">
        <Select
          className={fieldClass}
          value={get("status")}
          onChange={(e) => update("status", e.target.value)}
        >
          <option value="">Tümü</option>
          {STATUS_ORDER.map((status) => (
            <option key={status} value={status}>
              {STATUS_LABELS[status]}
            </option>
          ))}
        </Select>
      </Field>

      <Field label="Atanan">
        <Select
          className={fieldClass}
          value={get("assignee")}
          onChange={(e) => update("assignee", e.target.value)}
        >
          <option value="">Tümü</option>
          <option value="me">Bana atanan</option>
          <option value="none">Atanmamış</option>
          {members.map((member) => (
            <option key={member.id} value={member.id}>
              {member.name}
            </option>
          ))}
        </Select>
      </Field>

      <Field label="Etiket">
        <Select
          className={fieldClass}
          value={get("tag")}
          onChange={(e) => update("tag", e.target.value)}
        >
          <option value="">Tümü</option>
          {tags.map((tag) => (
            <option key={tag.id} value={tag.id}>
              {tag.name}
            </option>
          ))}
        </Select>
      </Field>

      <Field label="Bitiş (başlangıç)">
        <Input
          type="date"
          className={fieldClass}
          value={get("from")}
          onChange={(e) => update("from", e.target.value)}
        />
      </Field>

      <Field label="Bitiş (son)">
        <Input
          type="date"
          className={fieldClass}
          value={get("to")}
          onChange={(e) => update("to", e.target.value)}
        />
      </Field>

      <Field label="Sıralama">
        <Select
          className={fieldClass}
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
          variant="ghost"
          size="sm"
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

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-medium text-zinc-500">{label}</span>
      {children}
    </label>
  );
}
