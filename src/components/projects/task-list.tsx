"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { TaskPriority, TaskStatus } from "@/generated/prisma/client";
import { dueLabel, isOverdue } from "@/lib/format";
import { PRIORITY_LABELS, PRIORITY_TONES, STATUS_LABELS, STATUS_ORDER } from "@/lib/labels";
import { setTaskStatusAction } from "@/server/actions/tasks";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { BulkActionBar } from "@/components/ui/bulk-action-bar";
import { Checkbox, SELECTED_ROW_CLASS } from "@/components/ui/checkbox";
import { Select } from "@/components/ui/input";
import { TeamChip } from "@/components/ui/team-chip";
import { SMTP_NOT_CONFIGURED } from "@/lib/validation/task-email";
import { TaskEmailDialog } from "./task-email-dialog";

// Istemci bileseni src/lib/uploads.ts import etmemeli (node:fs cekiyor, Turbopack build'i
// kirar — bkz. CLAUDE.md "bilinmesi gereken tuzaklar"); avatar adresi sunucuda cozulur.
export type ListRow = {
  id: string;
  number: number;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: Date | null;
  assignee: { name: string; avatar: string | null } | null;
  team: { id: string; name: string; color: string } | null;
};

export function TaskList({
  tasks,
  projectId,
  projectKey,
  query,
  selectedTaskId,
  totalTasks,
  members,
  smtpReady,
}: {
  tasks: ListRow[];
  projectId: string;
  projectKey: string;
  query: string;
  selectedTaskId?: string;
  totalTasks: number;
  /** Toplu e-posta penceresindeki alici secenekleri (projenin aktif uyeleri). */
  members: { id: string; name: string }[];
  smtpReady: boolean;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [checked, setChecked] = useState<Set<string>>(() => new Set());
  const [emailOpen, setEmailOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Filtre degisince gorunmeyen gorevler secimden duser (render sirasinda karsilastirma;
  // effect icinde setState React Compiler kuralina takilir — bkz. task-board.tsx).
  const visibleKey = tasks.map((task) => task.id).join("|");
  const [prevVisibleKey, setPrevVisibleKey] = useState(visibleKey);
  if (visibleKey !== prevVisibleKey) {
    setPrevVisibleKey(visibleKey);
    const visible = new Set(tasks.map((task) => task.id));
    setChecked((prev) => new Set([...prev].filter((id) => visible.has(id))));
  }

  if (tasks.length === 0) {
    return (
      <p className="text-muted rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] py-16 text-center text-sm">
        {totalTasks === 0 ? "Bu projede henüz görev yok." : "Bu filtrelerle görev yok."}
      </p>
    );
  }

  function changeStatus(taskId: string, status: string) {
    startTransition(async () => {
      await setTaskStatusAction(taskId, status);
      router.refresh();
    });
  }

  function toggle(taskId: string) {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  }

  const allChecked = checked.size === tasks.length;
  const selectedIds = tasks.filter((task) => checked.has(task.id)).map((task) => task.id);

  return (
    <div className="overflow-x-auto rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] shadow-[var(--shadow-sm)]">
      <table className="table w-full text-sm">
        <thead>
          <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-left text-[11px] font-bold tracking-[0.06em] text-[var(--color-text-secondary)] uppercase">
            <th className="w-[40px] px-3 py-3">
              <Checkbox
                aria-label="Tümünü seç"
                checked={allChecked}
                onChange={() =>
                  setChecked(allChecked ? new Set() : new Set(tasks.map((task) => task.id)))
                }
              />
            </th>
            <th className="w-[90px] px-3 py-3">Kod</th>
            <th className="px-3 py-3">Görev</th>
            <th className="w-[175px] px-3 py-3">Durum</th>
            <th className="w-[105px] px-3 py-3">Öncelik</th>
            <th className="w-[160px] px-3 py-3">Atanan</th>
            <th className="w-[115px] px-3 py-3">Termin</th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((task) => {
            const overdue = isOverdue(
              task.dueDate,
              task.status === "DONE" || task.status === "CANCELLED",
            );
            const due = task.dueDate ? dueLabel(task.dueDate, task.status === "DONE") : null;
            return (
              <tr
                key={task.id}
                className={`border-b border-[var(--color-border)] transition-colors last:border-b-0 hover:bg-[var(--color-surface-subtle)] ${
                  checked.has(task.id)
                    ? SELECTED_ROW_CLASS
                    : task.id === selectedTaskId
                      ? "bg-[var(--color-accent-50)]"
                      : ""
                }`}
              >
                <td className="px-3 py-3">
                  <Checkbox
                    aria-label={`${projectKey}-${task.number} seç`}
                    checked={checked.has(task.id)}
                    onChange={() => toggle(task.id)}
                  />
                </td>
                <td className="px-3 py-3">
                  <Link
                    href={`/projects/${projectId}/tasks/${task.id}${query}`}
                    scroll={false}
                    className="rounded bg-[var(--color-primary-light)] px-1.5 py-0.5 text-[11px] font-bold tracking-wide text-[var(--color-primary)]"
                  >
                    {projectKey}-{task.number}
                  </Link>
                </td>
                <td className="px-3 py-3">
                  <Link
                    href={`/projects/${projectId}/tasks/${task.id}${query}`}
                    scroll={false}
                    className="font-semibold hover:text-[var(--color-primary)]"
                  >
                    {task.title}
                  </Link>
                </td>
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

      {notice && (
        <p role="status" className="text-muted mt-3 text-sm">
          {notice}
        </p>
      )}

      <BulkActionBar
        count={selectedIds.length}
        onClear={() => setChecked(new Set())}
        actions={[
          {
            label: "E-posta olarak gönder",
            variant: "primary",
            onClick: () => {
              if (smtpReady) setEmailOpen(true);
              else setNotice(SMTP_NOT_CONFIGURED);
            },
          },
        ]}
      />

      {emailOpen && (
        <TaskEmailDialog
          target={{ kind: "bulk", projectId, taskIds: selectedIds }}
          members={members}
          onClose={() => setEmailOpen(false)}
        />
      )}
    </div>
  );
}
