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
    <section className="flex flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-border)] pb-5">
        <div>
          <div className="mb-1 text-[11px] font-bold tracking-[0.12em] text-[var(--color-primary)] uppercase">
            İş akışı · başlangıç → termin
          </div>
          <h1 className="font-heading text-3xl leading-tight font-extrabold tracking-tight min-[901px]:text-[34px]">
            {AYLAR[month]} {year}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={prevHref}
            aria-label="Önceki ay"
            className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm font-medium shadow-xs transition-colors hover:bg-[var(--color-neutral-100)]"
          >
            ‹
          </Link>
          <Link
            href={todayHref}
            className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-1.5 text-sm font-semibold shadow-xs transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
          >
            Bugün
          </Link>
          <Link
            href={nextHref}
            aria-label="Sonraki ay"
            className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm font-medium shadow-xs transition-colors hover:bg-[var(--color-neutral-100)]"
          >
            ›
          </Link>
        </div>
      </header>

      <div className="overflow-hidden rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] shadow-[var(--shadow-sm)]">
        <div className="flex flex-wrap items-center gap-4 border-b border-[var(--color-border)] px-4 py-3">
          <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium">
            <input
              type="checkbox"
              checked={onlyUrgent}
              onChange={(e) => setOnlyUrgent(e.target.checked)}
              className="accent-[var(--color-primary)]"
            />
            Yalnızca acil işler
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-[13px] font-medium">
            <input
              type="checkbox"
              checked={showDone}
              onChange={(e) => setShowDone(e.target.checked)}
              className="accent-[var(--color-primary)]"
            />
            Tamamlananları göster
          </label>
          <span className="text-muted ml-auto text-xs">{summary}</span>
        </div>

        <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto border-b border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-4 py-2.5">
          <span className="text-muted mr-1.5 shrink-0 text-[11px] font-bold tracking-[0.08em] whitespace-nowrap uppercase">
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
                className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-left whitespace-nowrap transition-colors hover:border-[var(--color-accent-300)]"
              >
                <span
                  aria-hidden
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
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
          className="p-4 min-[901px]:hidden"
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
            <div className="grid grid-cols-7 border-b border-[var(--color-border)] bg-[var(--color-surface-subtle)]">
              {WEEKDAYS.map((w) => (
                <div
                  key={w}
                  className="text-muted border-r border-[var(--color-border)] px-3 py-2.5 text-[11px] font-bold tracking-[0.08em] uppercase last:border-r-0"
                >
                  {w}
                </div>
              ))}
            </div>
            {monthView.weeks.map((week) => (
              <div
                key={week.key}
                className="relative border-b border-[var(--color-border)] last:border-b-0"
              >
                <div className="absolute inset-0 grid grid-cols-7" aria-hidden="true">
                  {week.days.map((day) => (
                    <div
                      key={day.key}
                      className="border-r border-[var(--color-border)] last:border-r-0"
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
                        className={`font-heading rounded px-1.5 py-0.5 text-xs font-extrabold ${
                          day.isToday ? "bg-[var(--color-primary)] text-white" : ""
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
                      className="flex min-w-0 items-center gap-1.5 overflow-hidden rounded-sm border-0 border-l-[3px] px-2 text-xs whitespace-nowrap hover:brightness-95"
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
      </div>

      <div className="text-muted flex flex-wrap gap-x-6 gap-y-1.5 py-1 text-xs max-[900px]:hidden">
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
