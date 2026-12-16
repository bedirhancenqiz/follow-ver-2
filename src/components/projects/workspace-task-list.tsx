"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { dueLabel, isOverdue } from "@/lib/format";
import { PRIORITY_LABELS, PRIORITY_TONES, STATUS_LABELS, STATUS_ORDER } from "@/lib/labels";
import { setTaskStatusAction } from "@/server/actions/tasks";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/input";
import { TeamChip } from "@/components/ui/team-chip";
import type { WorkspaceTaskCard } from "./workspace-task-board";

export function WorkspaceTaskList({ tasks }: { tasks: WorkspaceTaskCard[] }) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  if (tasks.length === 0) {
    return (
      <p className="text-muted rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] py-16 text-center text-sm">
        Bu filtrelerle görev yok.
      </p>
    );
  }

  function changeStatus(taskId: string, status: string) {
    startTransition(async () => {
      await setTaskStatusAction(taskId, status);
      router.refresh();
    });
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] shadow-[var(--shadow-sm)]">
      <table className="table w-full text-sm">
        <thead>
          <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-left text-[11px] font-bold tracking-[0.06em] text-[var(--color-text-secondary)] uppercase">
            <th className="w-[90px] px-3 py-3">Kod</th>
            <th className="px-3 py-3">Görev</th>
            <th className="w-[155px] px-3 py-3">Proje</th>
            <th className="w-[175px] px-3 py-3">Durum</th>
            <th className="w-[105px] px-3 py-3">Öncelik</th>
            <th className="w-[160px] px-3 py-3">Atanan</th>
            <th className="w-[115px] px-3 py-3">Termin</th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((task) => {
            const overdue = isOverdue(task.dueDate, task.status === "DONE");
            const due = task.dueDate ? dueLabel(task.dueDate, task.status === "DONE") : null;
            const href = `/projects/${task.project.id}/tasks/${task.id}`;
            return (
              <tr
                key={task.id}
                className="border-b border-[var(--color-border)] transition-colors last:border-b-0 hover:bg-[var(--color-surface-subtle)]"
              >
                <td className="px-3 py-3">
                  <Link
                    href={href}
                    className="rounded bg-[var(--color-primary-light)] px-1.5 py-0.5 text-[11px] font-bold tracking-wide text-[var(--color-primary)]"
                  >
                    {task.project.key}-{task.number}
                  </Link>
                </td>
                <td className="px-3 py-3">
                  <Link href={href} className="font-semibold hover:text-[var(--color-primary)]">
                    {task.title}
                  </Link>
                </td>
                <td className="text-muted px-3 py-3 text-[13px]">{task.project.name}</td>
                <td className="px-2 py-2">
                  <Select
                    key={task.status}
                    aria-label="Durum"
                    className="min-h-[30px] text-[13px]"
                    defaultValue={task.status}
                    onChange={(event) => changeStatus(task.id, event.target.value)}
                  >
                    {STATUS_ORDER.map((status) => (
                      <option key={status} value={status}>
                        {STATUS_LABELS[status]}
                      </option>
                    ))}
                  </Select>
                </td>
                <td className="px-2 py-2">
                  <Badge tone={PRIORITY_TONES[task.priority]}>
                    {PRIORITY_LABELS[task.priority]}
                  </Badge>
                </td>
                <td className="px-2 py-2 text-[13px]">
                  {task.team && (
                    <span className="mb-1 block">
                      <TeamChip name={task.team.name} color={task.team.color} />
                    </span>
                  )}
                  {task.assignee ? (
                    <span className="flex items-center gap-2">
                      <Avatar
                        name={task.assignee.name}
                        src={task.assignee.avatar}
                        size={22}
                        variant="soft"
                      />
                      <span className="truncate">{task.assignee.name}</span>
                    </span>
                  ) : task.team ? null : (
                    <span className="text-muted">Atanmamış</span>
                  )}
                </td>
                <td
                  className={`px-2 py-2 text-[13px] ${
                    overdue ? "text-[var(--color-accent-700)]" : "text-muted"
                  }`}
                >
                  {due?.text ?? "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
