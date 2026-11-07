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
        className="w-full text-xs text-zinc-600 file:mr-3 file:rounded-md file:border file:border-zinc-300 file:bg-white file:px-2 file:py-1 file:text-xs file:text-zinc-800 hover:file:bg-zinc-100"
      />
      {state.error && <Alert kind="error">{state.error}</Alert>}
      <Button type="submit" size="sm" variant="secondary" disabled={pending}>
        {pending ? "Yükleniyor…" : "Dosya ekle"}
      </Button>
    </form>
  );
}
