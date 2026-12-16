import Link from "next/link";
import { dueLabel } from "@/lib/format";
import { PRIORITY_LABELS, PRIORITY_TONES, STATUS_LABELS, STATUS_TONES } from "@/lib/labels";
import { Badge } from "@/components/ui/badge";
import type { DashboardTask } from "@/server/queries/dashboard";

/** Dashboard bloklarinda kullanilan kisa gorev listesi (SPEC.md §5.2 "f-mytask"). */
export function TaskMiniList({
  tasks,
  emptyText,
  showStatus = false,
  limit,
}: {
  tasks: DashboardTask[];
  emptyText: string;
  showStatus?: boolean;
  limit?: number;
}) {
  if (tasks.length === 0) {
    return <p className="text-muted py-4 text-sm">{emptyText}</p>;
  }

  const shown = limit ? tasks.slice(0, limit) : tasks;

  return (
    <>
      <ul className="flex flex-col">
        {shown.map((task) => {
          const due = task.dueDate ? dueLabel(task.dueDate, task.status === "DONE") : null;
          return (
            <li key={task.id} className="border-b border-[var(--color-border)] last:border-b-0">
              <Link
                href={`/projects/${task.project.id}/tasks/${task.id}`}
                className="flex items-center gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-[var(--color-surface-subtle)]"
              >
                <span className="shrink-0 rounded bg-[var(--color-primary-light)] px-1.5 py-0.5 text-[11px] font-bold tracking-wide text-[var(--color-primary)]">
                  {task.project.key}-{task.number}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{task.title}</span>
                {showStatus && (
                  <Badge tone={STATUS_TONES[task.status]}>{STATUS_LABELS[task.status]}</Badge>
                )}
                <Badge tone={PRIORITY_TONES[task.priority]}>{PRIORITY_LABELS[task.priority]}</Badge>
                {due && (
                  <span
                    className={`w-22 shrink-0 text-right text-xs ${
                      due.alert ? "font-semibold text-[var(--color-error-text)]" : "text-muted"
                    }`}
                  >
                    {due.text}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
      {limit && tasks.length > limit && (
        <p className="text-muted mt-2 text-xs">+{tasks.length - limit} görev daha</p>
      )}
    </>
  );
}
