"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AYLAR,
  WEEKDAYS,
  buildMonth,
  type CalendarOwner,
  type CalendarTask,
  type UrgentMode,
} from "@/lib/calendar";

const URGENT_MODES: { value: UrgentMode; label: string }[] = [
  { value: "koyu", label: "Koyu ton" },
  { value: "desen", label: "Desen + işaret" },
  { value: "rozet", label: "ACİL rozeti" },
];

export function CalendarView({
  tasks,
  owners,
  year,
  month,
  todayMs,
}: {
  tasks: CalendarTask[];
  owners: CalendarOwner[];
  year: number;
  month: number;
  todayMs: number;
}) {
  const [urgentMode, setUrgentMode] = useState<UrgentMode>("koyu");
  const [onlyUrgent, setOnlyUrgent] = useState(false);
  const [showDone, setShowDone] = useState(true);
  const [owner, setOwner] = useState<string | null>(null);

  const monthView = useMemo(
    () => buildMonth(tasks, { year, month, showDone, onlyUrgent, urgentMode, owner, todayMs }),
    [tasks, year, month, showDone, onlyUrgent, urgentMode, owner, todayMs],
  );

  const urgentCount = monthView.monthTasks.filter((t) => t.priority === "URGENT").length;
  const ownerName = owner ? (owners.find((o) => o.id === owner)?.name ?? null) : null;
  const summary =
    (ownerName ? `${ownerName} öne çıkarıldı · ` : "") +
    `${monthView.monthTasks.length} iş · ${urgentCount} acil`;

  const prevHref = monthHref(month === 0 ? year - 1 : year, month === 0 ? 11 : month - 1);
  const nextHref = monthHref(month === 11 ? year + 1 : year, month === 11 ? 0 : month + 1);
  const todayHref = monthHref(new Date(todayMs).getUTCFullYear(), new Date(todayMs).getUTCMonth());

  return (
    <section className="flex flex-col">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-[var(--color-divider)] pb-4">
        <div>
          <div className="text-[11px] tracking-[0.1em] text-[var(--color-accent)] uppercase">
            İş akışı · başlangıç → termin
          </div>
          <h1 className="font-heading text-[40px] leading-none font-extrabold">
            {AYLAR[month]} {year}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={prevHref}
            aria-label="Önceki ay"
            className="border border-[var(--color-divider)] px-3 py-2 text-sm hover:bg-[color-mix(in_srgb,var(--color-text)_7%,transparent)]"
          >
            ‹
          </Link>
          <Link
            href={todayHref}
            className="border border-[var(--color-divider)] px-3 py-2 text-sm hover:bg-[color-mix(in_srgb,var(--color-text)_7%,transparent)]"
          >
            Bugün
          </Link>
          <Link
            href={nextHref}
            aria-label="Sonraki ay"
            className="border border-[var(--color-divider)] px-3 py-2 text-sm hover:bg-[color-mix(in_srgb,var(--color-text)_7%,transparent)]"
          >
            ›
          </Link>
        </div>
      </header>

      <div className="flex flex-wrap items-end gap-4 border-b border-[var(--color-divider)] py-3">
        <div className="field">
          <label className="mb-1.5 block text-xs text-[color-mix(in_srgb,var(--color-text)_70%,transparent)]">
            Acil işlerin gösterimi
          </label>
          <div className="seg inline-flex border border-[var(--color-divider)]">
            {URGENT_MODES.map((mode, index) => (
              <button
                key={mode.value}
                type="button"
                onClick={() => setUrgentMode(mode.value)}
                className={`px-3 py-1.5 text-[13px] ${index > 0 ? "border-l border-[var(--color-divider)]" : ""} ${
                  urgentMode === mode.value
                    ? "bg-[var(--color-accent)] text-[var(--color-bg)]"
                    : "hover:bg-[color-mix(in_srgb,var(--color-text)_7%,transparent)]"
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>
        <label className="flex cursor-pointer items-center gap-2 pb-2 text-[13px]">
          <input
            type="checkbox"
            checked={onlyUrgent}
            onChange={(e) => setOnlyUrgent(e.target.checked)}
          />
          Yalnızca acil işler
        </label>
        <label className="flex cursor-pointer items-center gap-2 pb-2 text-[13px]">
          <input
            type="checkbox"
            checked={showDone}
            onChange={(e) => setShowDone(e.target.checked)}
          />
          Tamamlananları göster
        </label>
        <span className="text-muted ml-auto pb-2 text-xs">{summary}</span>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b-2 border-[var(--color-divider)] py-3">
        <span className="text-muted mr-2 text-[11px] tracking-[0.09em] uppercase">Mail sahibi</span>
        {owners.map((o) => {
          const selected = owner === o.id;
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={selected}
              onClick={() => setOwner((current) => (current === o.id ? null : o.id))}
              style={selected ? { borderColor: o.colorBase, background: o.colorTint } : undefined}
              className="flex items-center gap-2 border border-[var(--color-divider)] px-2.5 py-1.5 text-left"
            >
              <span
                aria-hidden
                className="h-3.5 w-3.5 shrink-0"
                style={{ background: o.colorBase }}
              />
              <span className="flex flex-col leading-tight">
                <span className="text-[13px] font-semibold">{o.name}</span>
                <span className="text-muted text-[11px]">{o.email}</span>
              </span>
              <span className="font-heading ml-1 text-xs font-extrabold">
                {monthView.monthTasks.filter((t) => t.assignee?.id === o.id).length}
              </span>
            </button>
          );
        })}
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-[760px]">
          <div className="grid grid-cols-7 border-b-2 border-[var(--color-divider)]">
            {WEEKDAYS.map((w) => (
              <div
                key={w}
                className="text-muted border-r border-[var(--color-divider)] px-3 py-2.5 text-[11px] tracking-[0.08em] uppercase last:border-r-0"
              >
                {w}
              </div>
            ))}
          </div>
          {monthView.weeks.map((week) => (
            <div key={week.key} className="relative border-b border-[var(--color-divider)]">
              <div className="absolute inset-0 grid grid-cols-7" aria-hidden="true">
                {week.days.map((day) => (
                  <div
                    key={day.key}
                    className="border-r border-[var(--color-divider)] last:border-r-0"
                    style={{ background: day.bg }}
                  />
                ))}
              </div>
              <div
                className="relative grid min-h-[126px] grid-cols-7 pb-2.5"
                style={{ gridAutoRows: "26px", rowGap: 4 }}
              >
                {week.days.map((day) => (
                  <div
                    key={day.key}
                    className="flex items-center px-2 pt-1.5"
                    style={{ gridColumn: day.col, gridRow: 1 }}
                  >
                    <span
                      className={`font-heading px-1 py-px text-xs font-extrabold ${
                        day.isToday ? "bg-[var(--color-accent)] text-[var(--color-bg)]" : ""
                      }`}
                      style={{ opacity: day.inMonth ? 1 : 0.45 }}
                    >
                      {day.label}
                    </span>
                  </div>
                ))}
                {week.bars.map((bar) => (
                  <Link
                    key={bar.id}
                    href={`/projects/${bar.projectId}/tasks/${bar.id}`}
                    title={bar.tip}
                    style={bar.style}
                    className="flex min-w-0 items-center gap-1.5 overflow-hidden border-0 border-l-[3px] px-2 text-xs whitespace-nowrap hover:brightness-95"
                  >
                    {bar.badge && (
                      <span className="font-heading shrink-0 bg-[var(--color-text)] px-1 text-[10px] font-extrabold text-[var(--color-bg)]">
                        ACİL
                      </span>
                    )}
                    <span className="font-heading shrink-0 font-extrabold">{bar.lead}</span>
                    <span
                      className="min-w-0 flex-1 overflow-hidden text-ellipsis"
                      style={bar.titleStyle}
                    >
                      {bar.code} · {bar.title}
                    </span>
                    <span className="font-heading shrink-0 text-[10px] font-extrabold">
                      {bar.tail}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="text-muted flex flex-wrap gap-x-6 gap-y-1.5 py-4 text-xs">
        <span>Çubuk = başlangıç gününden termin gününe kadar</span>
        <span>◂ ▸ iş önceki / sonraki haftaya taşıyor</span>
        <span>Üstü çizili, soluk = tamamlandı</span>
        <span>⏰ = termini geçti</span>
        <span>Bir kişiye tıklayınca yalnız onun işleri öne çıkar</span>
      </div>
    </section>
  );
}

function monthHref(year: number, month: number): string {
  return `/calendar?year=${year}&month=${month}`;
}
