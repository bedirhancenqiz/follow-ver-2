"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AYLAR, WEEKDAYS, buildMonth, type CalendarOwner, type CalendarTask } from "@/lib/calendar";
import { CalendarAgenda } from "./calendar-agenda";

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
  const [onlyUrgent, setOnlyUrgent] = useState(false);
  const [showDone, setShowDone] = useState(true);
  const [owner, setOwner] = useState<string | null>(null);

  const monthView = useMemo(
    () => buildMonth(tasks, { year, month, showDone, onlyUrgent, owner, todayMs }),
    [tasks, year, month, showDone, onlyUrgent, owner, todayMs],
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

      <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto border-b-2 border-[var(--color-divider)] py-2.5">
        <span className="text-muted mr-1.5 shrink-0 text-[11px] tracking-[0.09em] whitespace-nowrap uppercase">
          Mail sahibi
        </span>
        {owners.map((o) => {
          const selected = owner === o.id;
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={selected}
              onClick={() => setOwner((current) => (current === o.id ? null : o.id))}
              title={`${o.name} <${o.email}>`}
              style={selected ? { borderColor: o.colorBase, background: o.colorTint } : undefined}
              className="flex shrink-0 items-center gap-1.5 border border-[var(--color-divider)] px-2 py-1 text-left whitespace-nowrap"
            >
              <span
                aria-hidden
                className="h-2.5 w-2.5 shrink-0"
                style={{ background: o.colorBase }}
              />
              <span className="text-xs leading-tight font-semibold">{o.name}</span>
              <span className="font-heading text-[11px] font-extrabold">
                {monthView.monthTasks.filter((t) => t.assignee?.id === o.id).length}
              </span>
            </button>
          );
        })}
      </div>

      <CalendarAgenda
        className="min-[901px]:hidden"
        tasks={tasks}
        year={year}
        month={month}
        showDone={showDone}
        onlyUrgent={onlyUrgent}
        owner={owner}
        todayMs={todayMs}
      />

      <div className="overflow-x-auto max-[900px]:hidden">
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

      <div className="text-muted flex flex-wrap gap-x-6 gap-y-1.5 py-4 text-xs max-[900px]:hidden">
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
