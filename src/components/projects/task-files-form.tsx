"use client";

import { useActionState } from "react";
import { uploadTaskFilesAction, type CommentState } from "@/server/actions/comments";
import { ALLOWED_ATTACHMENT_EXTENSIONS } from "@/lib/attachment-types";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

const ACCEPT = ALLOWED_ATTACHMENT_EXTENSIONS.map((ext) => `.${ext}`).join(",");

export function TaskFilesForm({ taskId }: { taskId: string }) {
  const [state, action, pending] = useActionState<CommentState, FormData>(
    uploadTaskFilesAction,
    {},
  );
  return (
    <form action={action} className="mt-2 space-y-2">
      <input type="hidden" name="taskId" value={taskId} />
      <input
        key={state.stamp ?? 0}
        type="file"
        name="files"
        multiple
        accept={ACCEPT}
        className="text-muted w-full text-xs file:mr-3 file:border file:border-[var(--color-divider)] file:bg-[var(--color-bg)] file:px-2 file:py-1 file:text-xs hover:file:bg-[color-mix(in_srgb,var(--color-text)_7%,transparent)]"
      />
      {state.error && <Alert kind="error">{state.error}</Alert>}
      <Button type="submit" size="sm" variant="secondary" disabled={pending}>
        {pending ? "Yükleniyor…" : "Dosya ekle"}
      </Button>
    </form>
  );
}
