"use client";

import { useActionState } from "react";
import { createTagAction, type ProjectState } from "@/server/actions/projects";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";

export function TagForm({ projectId }: { projectId: string }) {
  const [state, action, pending] = useActionState<ProjectState, FormData>(createTagAction, {});

  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="projectId" value={projectId} />
      <div className="flex flex-wrap items-center gap-2">
        <Input name="name" required maxLength={30} placeholder="Etiket adı" className="max-w-48" />
        <input
          name="color"
          type="color"
          defaultValue="#71717a"
          aria-label="Etiket rengi"
          className="h-9 w-12 cursor-pointer border border-[var(--color-divider)] bg-[var(--color-surface)] p-1"
        />
        <Button type="submit" disabled={pending}>
          {pending ? "Ekleniyor…" : "Ekle"}
        </Button>
      </div>
      {state.error && <Alert kind="error">{state.error}</Alert>}
      {state.ok && state.message && <Alert kind="success">{state.message}</Alert>}
    </form>
  );
}
