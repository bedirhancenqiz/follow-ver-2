"use client";

import { useActionState, useState } from "react";
import {
  emailTaskAction,
  emailTasksAction,
  type TaskEmailState,
} from "@/server/actions/task-email";
import { SMTP_NOT_CONFIGURED } from "@/lib/validation/task-email";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";

type Target =
  | { kind: "single"; taskId: string; label: string }
  | { kind: "bulk"; projectId: string; taskIds: string[] };

const MailIcon = () => (
  <svg
    aria-hidden="true"
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
  >
    <rect x="3" y="5" width="18" height="14" />
    <path d="M3 7l9 6 9-6" />
  </svg>
);

/**
 * Gorevi (veya listeden secilenleri) e-posta ile gonderme penceresi (8B): proje uyelerinden
 * secim + serbest adres + not. Her aliciya ayri e-posta gider; sonuc pencerede gosterilir.
 */
export function TaskEmailDialog({
  target,
  members,
  onClose,
}: {
  target: Target;
  members: { id: string; name: string }[];
  onClose: () => void;
}) {
  const [state, action, pending] = useActionState<TaskEmailState, FormData>(
    target.kind === "single" ? emailTaskAction : emailTasksAction,
    {},
  );
  const values = state.values;
  const title =
    target.kind === "single"
      ? `E-posta olarak gönder — ${target.label}`
      : `${target.taskIds.length} görevi e-posta ile gönder`;

  return (
    <Modal title={title} onClose={onClose}>
      {state.ok ? (
        <div className="flex flex-col gap-3">
          <Alert kind="success">{state.message}</Alert>
          <div>
            <Button type="button" onClick={onClose}>
              Kapat
            </Button>
          </div>
        </div>
      ) : (
        <form action={action} key={state.stamp ?? 0} className="flex flex-col gap-4">
          {target.kind === "single" ? (
            <input type="hidden" name="taskId" value={target.taskId} />
          ) : (
            <>
              <input type="hidden" name="projectId" value={target.projectId} />
              {target.taskIds.map((id) => (
                <input key={id} type="hidden" name="taskIds" value={id} />
              ))}
            </>
          )}

          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1.5 text-xs text-[color-mix(in_srgb,var(--color-text)_70%,transparent)]">
              Proje üyeleri
            </legend>
            {members.length === 0 ? (
              <p className="text-muted text-sm">Projede başka aktif üye yok.</p>
            ) : (
              <div className="grid max-h-48 gap-1.5 overflow-y-auto min-[901px]:grid-cols-2">
                {members.map((member) => (
                  <Checkbox
                    key={member.id}
                    name="memberIds"
                    value={member.id}
                    label={member.name}
                    defaultChecked={values?.memberIds.includes(member.id)}
                  />
                ))}
              </div>
            )}
          </fieldset>

          <div>
            <Label htmlFor="task-email-addresses">Diğer adresler</Label>
            <Textarea
              id="task-email-addresses"
              name="addresses"
              rows={2}
              className="min-h-0"
              placeholder="ornek@sirket.local, baska@sirket.local"
              defaultValue={values?.addresses}
            />
            <p className="text-muted mt-1 text-xs">Virgül veya satır ile ayırın.</p>
          </div>

          <div>
            <Label htmlFor="task-email-note">Not (isteğe bağlı)</Label>
            <Textarea
              id="task-email-note"
              name="note"
              rows={3}
              maxLength={2000}
              defaultValue={values?.note}
            />
          </div>

          {state.error && <Alert kind="error">{state.error}</Alert>}

          <div className="flex gap-2">
            <Button type="submit" disabled={pending}>
              {pending ? "Gönderiliyor…" : "Gönder"}
            </Button>
            <Button type="button" variant="ghost" onClick={onClose}>
              Vazgeç
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}

/** Gorev detayindaki dugme. SMTP yoksa devre disi kalir ve nedenini soyler. */
export function TaskEmailButton({
  taskId,
  label,
  members,
  smtpReady,
}: {
  taskId: string;
  label: string;
  members: { id: string; name: string }[];
  smtpReady: boolean;
}) {
  const [open, setOpen] = useState(false);

  if (!smtpReady) {
    return (
      <Button type="button" variant="secondary" size="sm" disabled title={SMTP_NOT_CONFIGURED}>
        <MailIcon />
        E-posta: SMTP yapılandırılmamış
      </Button>
    );
  }

  return (
    <>
      <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(true)}>
        <MailIcon />
        E-posta olarak gönder
      </Button>
      {open && (
        <TaskEmailDialog
          target={{ kind: "single", taskId, label }}
          members={members}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
