import Link from "next/link";
import { AYLAR, DAY_MS, WEEKDAYS, isOverdueCal, type CalendarTask } from "@/lib/calendar";

type AgendaDay = { key: number; label: string; tasks: CalendarTask[] };
type AgendaGroup = { key: string; title: string; days: AgendaDay[] };

const shortDate = (ms: number) => {
  const d = new Date(ms);
  return `${d.getUTCDate()} ${AYLAR[d.getUTCMonth()].slice(0, 3)}`;
};

const weekday = (ms: number) => WEEKDAYS[(new Date(ms).getUTCDay() + 6) % 7];

/**
 * Dar ekran listesi için gruplama: işler termine göre Bugün / Bu hafta (yarından pazara) /
 * Sonrası / Geçmiş gruplarına, grup içinde de günlere ayrılır. Ay ızgarasıyla aynı işler
 * (ayla kesişen, iptal olmayan) ve aynı onay kutuları geçerlidir. Boş grup dönmez.
 */
export function buildAgenda(
  tasks: CalendarTask[],
  opts: { year: number; month: number; showDone: boolean; onlyUrgent: boolean; todayMs: number },
): AgendaGroup[] {
  const firstMs = Date.UTC(opts.year, opts.month, 1);
  const lastMs = Date.UTC(opts.year, opts.month + 1, 0);
  const weekEndMs = opts.todayMs + (6 - ((new Date(opts.todayMs).getUTCDay() + 6) % 7)) * DAY_MS;

  const buckets: Record<string, CalendarTask[]> = { today: [], week: [], later: [], past: [] };
  for (const t of tasks) {
    if (t.status === "CANCELLED") continue;
    if (!opts.showDone && t.status === "DONE") continue;
    if (opts.onlyUrgent && t.priority !== "URGENT") continue;
    if (t.dueMs < firstMs || t.startMs > lastMs + DAY_MS - 1) continue;
    const key =
      t.dueMs < opts.todayMs
        ? "past"
        : t.dueMs < opts.todayMs + DAY_MS
          ? "today"
          : t.dueMs < weekEndMs + DAY_MS
            ? "week"
            : "later";
    buckets[key].push(t);
  }

  const titles: [string, string][] = [
    ["today", "Bugün"],
    ["week", "Bu hafta"],
    ["later", "Sonrası"],
    ["past", "Geçmiş"],
  ];
  return titles
    .filter(([key]) => buckets[key].length > 0)
    .map(([key, title]) => {
      const days = new Map<number, CalendarTask[]>();
      for (const t of [...buckets[key]].sort((a, b) => a.dueMs - b.dueMs)) {
        days.set(t.dueMs, [...(days.get(t.dueMs) ?? []), t]);
      }
      return {
        key,
        title,
        days: [...days].map(([ms, dayTasks]) => ({
          key: ms,
          label: `${shortDate(ms)} ${weekday(ms)}`,
          tasks: dayTasks,
        })),
      };
    });
}

/** Takvimin 900px ve altındaki görünümü: ay ızgarası yerine termine göre iş listesi. */
export function CalendarAgenda({
  tasks,
  year,
  month,
  showDone,
  onlyUrgent,
  owner,
  todayMs,
  className = "",
}: {
  tasks: CalendarTask[];
  year: number;
  month: number;
  showDone: boolean;
  onlyUrgent: boolean;
  owner: string | null;
  todayMs: number;
  className?: string;
}) {
  const groups = buildAgenda(tasks, { year, month, showDone, onlyUrgent, todayMs });

  if (groups.length === 0) {
    return <p className={`text-muted py-6 text-sm ${className}`}>Bu ayda iş yok</p>;
  }

  return (
    <div className={`flex flex-col ${className}`}>
      {groups.map((group) => (
        <section key={group.key} className="border-b border-[var(--color-divider)] py-3">
          <h2 className="font-heading text-[13px] font-extrabold tracking-[0.04em] uppercase">
            {group.title}
          </h2>
          {group.days.map((day) => (
            <div key={day.key} className="mt-2">
              <div className="text-muted text-[11px] tracking-[0.08em] uppercase">{day.label}</div>
              <ul className="mt-1 flex flex-col">
                {day.tasks.map((t) => {
                  const done = t.status === "DONE";
                  const dimmed = owner !== null && owner !== t.assignee?.id;
                  const overdue = isOverdueCal(t, todayMs);
                  return (
                    <li key={t.id} style={{ opacity: dimmed ? 0.15 : done ? 0.5 : 1 }}>
                      <Link
                        href={`/projects/${t.projectId}/tasks/${t.id}`}
                        title={
                          t.assignee ? `${t.assignee.name} <${t.assignee.email}>` : "Atanmamış"
                        }
                        className="flex items-center gap-2 py-1.5 text-[13px] hover:bg-[color-mix(in_srgb,var(--color-text)_7%,transparent)]"
                      >
                        <span
                          aria-hidden
                          className="h-3 w-3 shrink-0"
                          style={{
                            background: t.assignee?.colorBase ?? "var(--color-neutral-500)",
                          }}
                        />
                        <span
                          className="min-w-0 flex-1 truncate"
                          style={{
                            fontWeight: t.priority === "URGENT" ? 800 : 600,
                            textDecoration: done ? "line-through" : "none",
                          }}
                        >
                          {t.code} · {t.title}
                        </span>
                        <span
                          className={`shrink-0 text-xs ${overdue ? "text-[var(--color-accent-700)]" : "text-muted"}`}
                        >
                          {overdue ? "⏰ " : ""}
                          {t.startMs < t.dueMs ? `${shortDate(t.startMs)} → ` : ""}
                          {shortDate(t.dueMs)}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
