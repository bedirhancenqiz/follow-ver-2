import Link from "next/link";
import { formatDueDate, isOverdue } from "@/lib/format";
import { PRIORITY_LABELS, PRIORITY_TONES, STATUS_LABELS, STATUS_TONES } from "@/lib/labels";
import { Badge } from "@/components/ui/badge";
import type { DashboardTask } from "@/server/queries/dashboard";

/** Dashboard bloklarinda kullanilan kisa gorev listesi. */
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
    return <p className="py-4 text-sm text-zinc-500">{emptyText}</p>;
  }

  const shown = limit ? tasks.slice(0, limit) : tasks;

  return (
    <>
      <ul className="divide-y divide-zinc-100">
        {shown.map((task) => (
          <li key={task.id}>
            <Link
              href={`/projects/${task.project.id}/tasks/${task.id}`}
              className="-mx-2 flex items-center gap-2 rounded px-2 py-2 hover:bg-zinc-50"
            >
              <span className="shrink-0 font-mono text-xs text-zinc-500">
                {task.project.key}-{task.number}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm text-zinc-900">{task.title}</span>
              {showStatus && (
                <Badge tone={STATUS_TONES[task.status]}>{STATUS_LABELS[task.status]}</Badge>
              )}
              <Badge tone={PRIORITY_TONES[task.priority]}>{PRIORITY_LABELS[task.priority]}</Badge>
              {task.dueDate && (
                <span
                  className={`shrink-0 text-xs ${
                    isOverdue(task.dueDate, false) ? "font-medium text-red-600" : "text-zinc-500"
                  }`}
                >
                  {formatDueDate(task.dueDate)}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
      {limit && tasks.length > limit && (
        <p className="mt-2 text-xs text-zinc-500">+{tasks.length - limit} görev daha</p>
      )}
    </>
  );
}
