"use client";

import { useActionState, useState } from "react";
import { updateProjectAction, type ProjectState } from "@/server/actions/projects";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";

export function ProjectSettingsForm({
  projectId,
  name,
  description,
}: {
  projectId: string;
  name: string;
  description: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<ProjectState, FormData>(updateProjectAction, {});

  if (!open) {
    return (
      <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(true)}>
        Düzenle
      </Button>
    );
  }

  return (
    <form
      action={action}
      className="w-full max-w-md space-y-3 border border-[var(--color-divider)] bg-[var(--color-surface)] p-4"
    >
      <input type="hidden" name="projectId" value={projectId} />
      <div>
        <Label htmlFor="project-name">Proje adı</Label>
        <Input id="project-name" name="name" defaultValue={name} required minLength={2} />
      </div>
      <div>
        <Label htmlFor="project-description">Açıklama</Label>
        <Textarea
          id="project-description"
          name="description"
          rows={2}
          defaultValue={description ?? ""}
        />
      </div>
      {state.error && <Alert kind="error">{state.error}</Alert>}
      {state.ok && state.message && <Alert kind="success">{state.message}</Alert>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Kaydediliyor…" : "Kaydet"}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
          Kapat
        </Button>
      </div>
    </form>
  );
}
