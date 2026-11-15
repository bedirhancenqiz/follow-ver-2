"use client";

import { useActionState, useRef } from "react";
import type { TaskPriority, TaskStatus } from "@/generated/prisma/client";
import { PRIORITY_LABELS, PRIORITY_ORDER, STATUS_LABELS, STATUS_ORDER } from "@/lib/labels";
import { updateTaskAction, type TaskState } from "@/server/actions/tasks";
import { Input, Select } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import type { TaskFormValues } from "./task-form";

/**
 * Görev detayının sağ sütunu (SPEC.md §5.4): Durum/Öncelik/Atanan/Başlangıç/Termin her
 * değişiklikte anında kaydedilir (ayrı bir "Kaydet" düğmesi yok). Başlık/açıklama/etiket
 * düzenlemesi ayrı kalır (bkz. TaskEditForm) — tasarımda bu alanlar hiç düzenlenmiyor.
 */
export function TaskQuickFields({
  projectId,
  members,
  teams,
  values,
}: {
  projectId: string;
  members: { id: string; name: string }[];
  teams: { id: string; name: string; color: string }[];
  values: TaskFormValues;
}) {
  const [state, action, pending] = useActionState<TaskState, FormData>(updateTaskAction, {});
  const formRef = useRef<HTMLFormElement>(null);

  // React 19 formu her aksiyondan sonra sifirlar; sunucudan donen ham degerler (basarida da)
  // gosterilir, boylece sunucu normalizasyonu (ör. baslangic > terminse baslangic = termin)
  // yansir (bkz. TaskForm — ayni desen).
  const echo = state.values;
  const current = echo
    ? {
        title: echo.title,
        description: echo.description,
        assigneeId: echo.assigneeId,
        teamId: echo.teamId,
        status: echo.status as TaskStatus,
        priority: echo.priority as TaskPriority,
        startDate: echo.startDate,
        dueDate: echo.dueDate,
        tagIds: echo.tagIds,
      }
    : values;

  function autoSubmit() {
    formRef.current?.requestSubmit();
  }

  return (
    <form ref={formRef} action={action} className="flex flex-col gap-4">
      <input type="hidden" name="projectId" value={projectId} />
      <input type="hidden" name="taskId" value={values.taskId} />
      <div key={state.stamp ?? 0} className="contents">
        <input type="hidden" name="title" value={current.title} />
        <input type="hidden" name="description" value={current.description} />
        {current.tagIds.map((id) => (
          <input key={id} type="hidden" name="tagIds" value={id} />
        ))}

        <div className="field">
          <label className="mb-1.5 block text-xs text-[color-mix(in_srgb,var(--color-text)_70%,transparent)]">
            Durum
          </label>
          <div className="flex flex-col gap-0.5">
            {STATUS_ORDER.map((status) => (
              <label
                key={status}
                className={`font-heading cursor-pointer border border-[var(--color-divider)] px-3 py-2 text-[13px] font-extrabold ${
                  current.status === status
                    ? "bg-[var(--color-accent)] text-[var(--color-bg)]"
                    : "hover:border-[var(--color-accent)]"
                }`}
              >
                <input
                  type="radio"
                  name="status"
                  value={status}
                  defaultChecked={current.status === status}
                  onChange={autoSubmit}
                  className="sr-only"
                />
                {STATUS_LABELS[status]}
              </label>
            ))}
          </div>
        </div>

        <div className="field">
          <label className="mb-1.5 block text-xs text-[color-mix(in_srgb,var(--color-text)_70%,transparent)]">
            Öncelik
          </label>
          <Select name="priority" defaultValue={current.priority} onChange={autoSubmit}>
            {PRIORITY_ORDER.map((priority) => (
              <option key={priority} value={priority}>
                {PRIORITY_LABELS[priority]}
              </option>
            ))}
          </Select>
        </div>

        <div className="field">
          <label className="mb-1.5 block text-xs text-[color-mix(in_srgb,var(--color-text)_70%,transparent)]">
            Atanan
          </label>
          <Select name="assigneeId" defaultValue={current.assigneeId} onChange={autoSubmit}>
            <option value="">Atanmamış</option>
            {members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="field">
          <label className="mb-1.5 block text-xs text-[color-mix(in_srgb,var(--color-text)_70%,transparent)]">
            Birim
          </label>
          <Select name="teamId" defaultValue={current.teamId} onChange={autoSubmit}>
            <option value="">Birim yok</option>
            {teams.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="field">
          <label className="mb-1.5 block text-xs text-[color-mix(in_srgb,var(--color-text)_70%,transparent)]">
            Başlangıç
          </label>
          <Input
            type="date"
            name="startDate"
            defaultValue={current.startDate}
            onChange={autoSubmit}
          />
        </div>

        <div className="field">
          <label className="mb-1.5 block text-xs text-[color-mix(in_srgb,var(--color-text)_70%,transparent)]">
            Termin
          </label>
          <Input type="date" name="dueDate" defaultValue={current.dueDate} onChange={autoSubmit} />
        </div>
      </div>

      {pending && <p className="text-muted text-xs">Kaydediliyor…</p>}
      {state.error && <Alert kind="error">{state.error}</Alert>}
    </form>
  );
}
