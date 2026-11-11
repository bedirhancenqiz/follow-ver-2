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
import { SMTP_NOT_CONFIGURED } from "@/lib/validation/task-email";
import { TaskEmailDialog } from "./task-email-dialog";
import { TagChip } from "./tag-chip";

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
  tags: { id: string; name: string; color: string }[];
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
      <p className="text-muted border-t-2 border-[var(--color-divider)] py-16 text-center text-sm">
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
    <div className="overflow-x-auto">
      <table className="table w-full text-sm">
        <thead>
          <tr className="border-b-2 border-[var(--color-divider)] text-left text-[11px] tracking-[0.08em] uppercase">
            <th className="w-[34px] px-2 py-2 font-normal">
              <Checkbox
                aria-label="Tümünü seç"
                checked={allChecked}
                onChange={() =>
                  setChecked(allChecked ? new Set() : new Set(tasks.map((task) => task.id)))
                }
              />
            </th>
            <th className="w-[78px] px-2 py-2 font-normal">Kod</th>
            <th className="px-2 py-2 font-normal">Görev</th>
            <th className="w-[170px] px-2 py-2 font-normal">Durum</th>
            <th className="w-[100px] px-2 py-2 font-normal">Öncelik</th>
            <th className="w-[150px] px-2 py-2 font-normal">Atanan</th>
            <th className="w-[110px] px-2 py-2 font-normal">Termin</th>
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
                className={`border-b border-[var(--color-divider)] ${
                  checked.has(task.id)
                    ? SELECTED_ROW_CLASS
                    : task.id === selectedTaskId
                      ? "bg-[color-mix(in_srgb,var(--color-text)_4%,transparent)]"
                      : ""
                }`}
              >
                <td className="px-2 py-2">
                  <Checkbox
                    aria-label={`${projectKey}-${task.number} seç`}
                    checked={checked.has(task.id)}
                    onChange={() => toggle(task.id)}
                  />
                </td>
                <td className="px-2 py-2">
                  <Link
                    href={`/projects/${projectId}/tasks/${task.id}${query}`}
                    scroll={false}
                    className="text-[12px] tracking-wide text-[var(--color-accent-700)]"
                  >
                    {projectKey}-{task.number}
                  </Link>
                </td>
                <td className="px-2 py-2">
                  <Link
                    href={`/projects/${projectId}/tasks/${task.id}${query}`}
                    scroll={false}
                    className="font-semibold hover:text-[var(--color-accent)]"
                  >
                    {task.title}
                  </Link>
                  {task.tags.length > 0 && (
                    <span className="ml-2 inline-flex flex-wrap gap-1 align-middle">
                      {task.tags.map((tag) => (
                        <TagChip key={tag.id} name={tag.name} color={tag.color} />
                      ))}
                    </span>
                  )}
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
                  ) : (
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
