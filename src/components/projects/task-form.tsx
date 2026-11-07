"use client";

import { useActionState } from "react";
import type { TaskPriority, TaskStatus } from "@/generated/prisma/client";
import { PRIORITY_LABELS, PRIORITY_ORDER, STATUS_LABELS, STATUS_ORDER } from "@/lib/labels";
import { createTaskAction, updateTaskAction, type TaskState } from "@/server/actions/tasks";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { MentionTextarea } from "@/components/projects/mention-textarea";

export type TaskFormValues = {
  taskId?: string;
  title: string;
  description: string;
  assigneeId: string;
  status: TaskStatus;
  priority: TaskPriority;
  startDate: string;
  dueDate: string;
  tagIds: string[];
};

export const EMPTY_TASK: TaskFormValues = {
  title: "",
  description: "",
  assigneeId: "",
  status: "TODO",
  priority: "MEDIUM",
  startDate: "",
  dueDate: "",
  tagIds: [],
};

export function TaskForm({
  projectId,
  members,
  tags,
  mode,
  values = EMPTY_TASK,
  onCancel,
  idPrefix,
}: {
  projectId: string;
  members: { id: string; name: string }[];
  tags: { id: string; name: string; color: string }[];
  mode: "create" | "edit";
  values?: TaskFormValues;
  onCancel?: () => void;
  idPrefix: string;
}) {
  const [state, action, pending] = useActionState<TaskState, FormData>(
    mode === "create" ? createTaskAction : updateTaskAction,
    {},
  );

  // React 19 form'u aksiyondan sonra sifirlar. Hata halinde sunucudan donen ham degerler,
  // basarili olusturmada bos degerler kullanilir; stamp alanlari yeniden kurar.
  const echo = state.values;
  const current: TaskFormValues = echo
    ? {
        taskId: values.taskId,
        title: echo.title,
        description: echo.description,
        assigneeId: echo.assigneeId,
        status: echo.status as TaskStatus,
        priority: echo.priority as TaskPriority,
        startDate: echo.startDate,
        dueDate: echo.dueDate,
        tagIds: echo.tagIds,
      }
    : values;

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="projectId" value={projectId} />
      {values.taskId && <input type="hidden" name="taskId" value={values.taskId} />}
      <div key={state.stamp ?? 0} className="space-y-3">
        <div>
          <Label htmlFor={`${idPrefix}-title`}>Başlık</Label>
          <Input
            id={`${idPrefix}-title`}
            name="title"
            required
            minLength={2}
            maxLength={200}
            defaultValue={current.title}
          />
        </div>

        <div>
          <Label htmlFor={`${idPrefix}-description`}>Açıklama</Label>
          <MentionTextarea
            id={`${idPrefix}-description`}
            name="description"
            members={members}
            rows={4}
            maxLength={10000}
            defaultValue={current.description}
            placeholder="@ ile kişi etiketleyin; Atanan boşsa görev ilk etiketlenen kişiye atanır"
          />
          <p className="text-muted mt-1 text-xs">
            Markdown desteklenir: **kalın**, *italik*, `kod`, - liste, [bağlantı](adres)
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor={`${idPrefix}-assignee`}>Atanan</Label>
            <Select id={`${idPrefix}-assignee`} name="assigneeId" defaultValue={current.assigneeId}>
              <option value="">Atanmamış</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor={`${idPrefix}-start`}>Başlangıç</Label>
            <Input
              id={`${idPrefix}-start`}
              name="startDate"
              type="date"
              defaultValue={current.startDate}
            />
          </div>
          <div>
            <Label htmlFor={`${idPrefix}-due`}>Termin</Label>
            <Input
              id={`${idPrefix}-due`}
              name="dueDate"
              type="date"
              defaultValue={current.dueDate}
            />
          </div>
          <div>
            <Label htmlFor={`${idPrefix}-status`}>Durum</Label>
            <Select id={`${idPrefix}-status`} name="status" defaultValue={current.status}>
              {STATUS_ORDER.map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABELS[status]}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor={`${idPrefix}-priority`}>Öncelik</Label>
            <Select id={`${idPrefix}-priority`} name="priority" defaultValue={current.priority}>
              {PRIORITY_ORDER.map((priority) => (
                <option key={priority} value={priority}>
                  {PRIORITY_LABELS[priority]}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {tags.length > 0 && (
          <fieldset>
            <legend className="mb-1.5 text-xs text-[color-mix(in_srgb,var(--color-text)_70%,transparent)]">
              Etiketler
            </legend>
            <div className="flex flex-wrap gap-2">
              {tags.map((tag) => (
                <label
                  key={tag.id}
                  className="flex cursor-pointer items-center gap-1.5 border border-[var(--color-divider)] px-2 py-1 text-xs hover:bg-[color-mix(in_srgb,var(--color-text)_7%,transparent)]"
                >
                  <input
                    type="checkbox"
                    name="tagIds"
                    value={tag.id}
                    defaultChecked={current.tagIds.includes(tag.id)}
                  />
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: tag.color }} />
                  {tag.name}
                </label>
              ))}
            </div>
          </fieldset>
        )}
      </div>

      {state.error && <Alert kind="error">{state.error}</Alert>}
      {state.ok && state.message && <Alert kind="success">{state.message}</Alert>}

      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="secondary" onClick={onCancel}>
            Vazgeç
          </Button>
        )}
        <Button type="submit" disabled={pending}>
          {pending ? "Kaydediliyor…" : mode === "create" ? "Görevi oluştur" : "Kaydet"}
        </Button>
      </div>
    </form>
  );
}
