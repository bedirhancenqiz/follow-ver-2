"use client";

import { useActionState, useState } from "react";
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
  teamId: string;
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
  teamId: "",
  status: "TODO",
  priority: "MEDIUM",
  startDate: "",
  dueDate: "",
  tagIds: [],
};

export function TaskForm({
  projectId,
  members,
  teams,
  mode,
  values = EMPTY_TASK,
  onCancel,
  onSaved,
  idPrefix,
}: {
  projectId: string;
  members: { id: string; name: string }[];
  teams: { id: string; name: string; color: string }[];
  mode: "create" | "edit";
  values?: TaskFormValues;
  onCancel?: () => void;
  /** Basarili kayittan sonra (ör. pencereyi kapatip kucuk bildirim gostermek icin). */
  onSaved?: (message: string) => void;
  idPrefix: string;
}) {
  // Geri cagri action icinde yapilir (effect'te setState React Compiler kuralina takilir).
  const [state, action, pending] = useActionState<TaskState, FormData>(async (prev, formData) => {
    const result = await (mode === "create" ? createTaskAction : updateTaskAction)(prev, formData);
    if (result.ok && onSaved) onSaved(result.message ?? "Kaydedildi.");
    return result;
  }, {});

  // React 19 form'u aksiyondan sonra sifirlar. Hata halinde sunucudan donen ham degerler,
  // basarili olusturmada bos degerler kullanilir; stamp alanlari yeniden kurar.
  const echo = state.values;
  const current: TaskFormValues = echo
    ? {
        taskId: values.taskId,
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
            placeholder="@ ile kişi etiketleyin; Atanan ve Birim boşsa görev ilk etiketlenen kişiye atanır"
          />
          <p className="text-muted mt-1 text-xs">
            Markdown desteklenir: **kalın**, *italik*, `kod`, - liste, [bağlantı](adres)
          </p>
        </div>

        {/* Proje etiketleri formda gosterilmez (atama birimle yapilir); duzenlemede mevcut
            etiketler kaybolmasin diye aynen geri gonderilir (updateTaskAction etiketleri
            silip yeniden yazar). */}
        {current.tagIds.map((id) => (
          <input key={id} type="hidden" name="tagIds" value={id} />
        ))}

        <AssignmentFields
          idPrefix={idPrefix}
          members={members}
          teams={teams}
          initialTeamId={current.teamId}
          initialAssigneeId={current.assigneeId}
        >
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
            <Label htmlFor={`${idPrefix}-priority`}>Öncelik</Label>
            <Select id={`${idPrefix}-priority`} name="priority" defaultValue={current.priority}>
              {PRIORITY_ORDER.map((priority) => (
                <option key={priority} value={priority}>
                  {PRIORITY_LABELS[priority]}
                </option>
              ))}
            </Select>
          </div>
        </AssignmentFields>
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

/**
 * Atama: once birim (aciklamanin hemen altinda, rozet olarak), sonra kisi. Birim secilince gorev
 * birimin tamamina gider ve "Atanan" pasife duser (secili kisi gonderilmez). Ayni rozete tekrar
 * tiklamak secimi kaldirir. Durum, form her yanitta `key` ile yeniden kuruldugu icin burada tutulur.
 */
function AssignmentFields({
  idPrefix,
  members,
  teams,
  initialTeamId,
  initialAssigneeId,
  children,
}: {
  idPrefix: string;
  members: { id: string; name: string }[];
  teams: { id: string; name: string; color: string }[];
  initialTeamId: string;
  initialAssigneeId: string;
  children: React.ReactNode;
}) {
  const [teamId, setTeamId] = useState(initialTeamId);
  const team = teams.find((t) => t.id === teamId);

  return (
    <>
      <fieldset>
        <legend className="mb-1.5 text-xs text-[color-mix(in_srgb,var(--color-text)_70%,transparent)]">
          Birim
        </legend>
        <input type="hidden" name="teamId" value={teamId} />
        {teams.length === 0 ? (
          <p className="text-muted text-xs">
            Henüz birim yok. Yönetici &quot;Birimler&quot; sayfasından ekleyebilir.
          </p>
        ) : (
          <div role="group" aria-label="Birim" className="flex flex-wrap gap-2">
            {teams.map((option) => {
              const selected = option.id === teamId;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setTeamId(selected ? "" : option.id)}
                  className={`flex items-center gap-1.5 border px-2.5 py-1 text-xs font-semibold ${
                    selected
                      ? "text-[var(--color-text)]"
                      : "border-[var(--color-divider)] hover:border-[color-mix(in_srgb,var(--color-text)_45%,transparent)]"
                  }`}
                  style={
                    selected
                      ? {
                          borderColor: option.color,
                          backgroundColor: `color-mix(in srgb, ${option.color} 18%, transparent)`,
                        }
                      : undefined
                  }
                >
                  <span className="h-2 w-2 shrink-0" style={{ backgroundColor: option.color }} />
                  {option.name}
                  {selected && <span aria-hidden>✓</span>}
                </button>
              );
            })}
          </div>
        )}
        {team && (
          <p className="text-muted mt-1.5 text-xs">
            Görev {team.name} biriminin tamamına atanır; birimin bu projedeki üyeleri bildirim alır.
          </p>
        )}
      </fieldset>

      <div className="grid gap-3 min-[901px]:grid-cols-2">
        <div>
          <Label htmlFor={`${idPrefix}-assignee`}>Atanan</Label>
          <Select
            id={`${idPrefix}-assignee`}
            name="assigneeId"
            defaultValue={initialAssigneeId}
            disabled={Boolean(team)}
            title={
              team ? "Görev birime atandı; kişi seçmek için birim seçimini kaldırın." : undefined
            }
            className="disabled:cursor-not-allowed disabled:opacity-45"
          >
            <option value="">{team ? `${team.name} birimi` : "Atanmamış"}</option>
            {members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </Select>
        </div>
        {children}
      </div>
    </>
  );
}
