"use client";

import { useActionState, useState } from "react";
import { createProjectAction, type ProjectState } from "@/server/actions/projects";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { DueReminderSelect } from "./due-reminder-select";

export function NewProjectForm() {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<ProjectState, FormData>(createProjectAction, {});

  if (!open) {
    return (
      <Button type="button" onClick={() => setOpen(true)}>
        Yeni proje
      </Button>
    );
  }

  return (
    <form
      action={action}
      className="w-full max-w-xl space-y-3 border border-[var(--color-divider)] bg-[var(--color-surface)] p-5"
    >
      <div className="grid gap-3 min-[901px]:grid-cols-[140px_1fr]">
        <div>
          <Label htmlFor="key">Kod</Label>
          <Input id="key" name="key" required placeholder="SAT" maxLength={10} />
        </div>
        <div>
          <Label htmlFor="name">Proje adı</Label>
          <Input id="name" name="name" required minLength={2} placeholder="Satış" />
        </div>
      </div>
      <div>
        <Label htmlFor="description">Açıklama</Label>
        <Textarea id="description" name="description" rows={2} />
      </div>
      <DueReminderSelect id="due-reminder" />
      {state.error && <Alert kind="error">{state.error}</Alert>}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Oluşturuluyor…" : "Oluştur"}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Vazgeç
        </Button>
      </div>
      <p className="text-muted text-xs">
        Kod görev numaralarında kullanılır (ör. SAT-42) ve sonradan değiştirilemez. Projeyi
        oluşturan kişi proje sahibi olur.
      </p>
    </form>
  );
}
