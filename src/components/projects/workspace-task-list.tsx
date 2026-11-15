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
      <p className="text-muted border-t-2 border-[var(--color-divider)] py-16 text-center text-sm">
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
    <div className="overflow-x-auto">
      <table className="table w-full text-sm">
        <thead>
          <tr className="border-b-2 border-[var(--color-divider)] text-left text-[11px] tracking-[0.08em] uppercase">
            <th className="w-[78px] px-2 py-2 font-normal">Kod</th>
            <th className="px-2 py-2 font-normal">Görev</th>
            <th className="w-[150px] px-2 py-2 font-normal">Proje</th>
            <th className="w-[170px] px-2 py-2 font-normal">Durum</th>
            <th className="w-[100px] px-2 py-2 font-normal">Öncelik</th>
            <th className="w-[150px] px-2 py-2 font-normal">Atanan</th>
            <th className="w-[110px] px-2 py-2 font-normal">Termin</th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((task) => {
            const overdue = isOverdue(task.dueDate, task.status === "DONE");
            const due = task.dueDate ? dueLabel(task.dueDate, task.status === "DONE") : null;
            const href = `/projects/${task.project.id}/tasks/${task.id}`;
            return (
              <tr key={task.id} className="border-b border-[var(--color-divider)]">
                <td className="px-2 py-2">
                  <Link
                    href={href}
                    className="text-[12px] tracking-wide text-[var(--color-accent-700)]"
                  >
                    {task.project.key}-{task.number}
                  </Link>
                </td>
                <td className="px-2 py-2">
                  <Link href={href} className="font-semibold hover:text-[var(--color-accent)]">
                    {task.title}
                  </Link>
                </td>
                <td className="text-muted px-2 py-2 text-[13px]">{task.project.name}</td>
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
