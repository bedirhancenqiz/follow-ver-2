import Link from "next/link";
import { formatDueDate, isOverdue } from "@/lib/format";
import { PRIORITY_LABELS, PRIORITY_TONES, STATUS_LABELS, STATUS_TONES } from "@/lib/labels";
import { avatarUrl } from "@/lib/uploads";
import type { BoardTask } from "@/server/queries/projects";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { TagChip } from "./tag-chip";

export function TaskList({
  tasks,
  projectId,
  projectKey,
  query,
  selectedTaskId,
  totalTasks,
}: {
  tasks: BoardTask[];
  projectId: string;
  projectKey: string;
  query: string;
  selectedTaskId?: string;
  totalTasks: number;
}) {
  if (tasks.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-zinc-300 bg-white px-5 py-8 text-center text-sm text-zinc-500">
        {totalTasks === 0
          ? "Bu projede henüz görev yok."
          : "Filtrelere uyan görev yok. Filtreleri temizleyip tekrar deneyin."}
      </p>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
      <ul className="divide-y divide-zinc-100">
        {tasks.map((task) => {
          const overdue = isOverdue(
            task.dueDate,
            task.status === "DONE" || task.status === "CANCELLED",
          );
          return (
            <li key={task.id}>
              <Link
                href={`/projects/${projectId}/tasks/${task.id}${query}`}
                scroll={false}
                className={`flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 hover:bg-zinc-50 ${
                  task.id === selectedTaskId ? "bg-zinc-100" : ""
                }`}
              >
                <span className="w-20 shrink-0 font-mono text-xs text-zinc-500">
                  {projectKey}-{task.number}
                </span>
                <span className="min-w-40 flex-1 text-sm font-medium text-zinc-900">
                  {task.title}
                </span>
                {task.tags.length > 0 && (
                  <span className="flex flex-wrap gap-1">
                    {task.tags.map(({ tag }) => (
                      <TagChip key={tag.id} name={tag.name} color={tag.color} />
                    ))}
                  </span>
                )}
                <Badge tone={STATUS_TONES[task.status]}>{STATUS_LABELS[task.status]}</Badge>
                <Badge tone={PRIORITY_TONES[task.priority]}>{PRIORITY_LABELS[task.priority]}</Badge>
                <span
                  className={`w-28 shrink-0 text-xs ${overdue ? "font-medium text-red-600" : "text-zinc-500"}`}
                >
                  {task.dueDate ? formatDueDate(task.dueDate) : "—"}
                </span>
                <span className="flex w-32 shrink-0 items-center gap-2">
                  {task.assignee ? (
                    <>
                      <Avatar
                        name={task.assignee.name}
                        src={avatarUrl(task.assignee.avatarPath)}
                        size={22}
                      />
                      <span className="truncate text-xs text-zinc-600">{task.assignee.name}</span>
                    </>
                  ) : (
                    <span className="text-xs text-zinc-400">Atanmamış</span>
                  )}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
