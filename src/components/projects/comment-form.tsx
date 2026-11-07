"use client";

import { useActionState } from "react";
import { createCommentAction, type CommentState } from "@/server/actions/comments";
import { ALLOWED_ATTACHMENT_EXTENSIONS } from "@/lib/attachment-types";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { MentionTextarea } from "./mention-textarea";

const ACCEPT = ALLOWED_ATTACHMENT_EXTENSIONS.map((ext) => `.${ext}`).join(",");

export function CommentForm({
  taskId,
  members,
}: {
  taskId: string;
  members: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState<CommentState, FormData>(createCommentAction, {});

  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="taskId" value={taskId} />
      {/* React 19 form'u aksiyondan sonra sifirlar; alanlar stamp ile yeniden kurulur,
          hata halinde yazilan metin geri konur. */}
      <div key={state.stamp ?? 0} className="space-y-2">
        <MentionTextarea
          id={`comment-${taskId}`}
          name="body"
          members={members}
          defaultValue={state.body ?? ""}
          placeholder="Yorum yazın… @ ile ekip arkadaşınızı etiketleyin"
        />
        <input
          type="file"
          name="files"
          multiple
          accept={ACCEPT}
          className="w-full text-xs text-zinc-600 file:mr-3 file:rounded-md file:border file:border-zinc-300 file:bg-white file:px-2 file:py-1 file:text-xs file:text-zinc-800 hover:file:bg-zinc-100"
        />
      </div>
      {state.error && <Alert kind="error">{state.error}</Alert>}
      <div className="flex items-center gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Gönderiliyor…" : "Yorum ekle"}
        </Button>
        <span className="text-xs text-zinc-500">
          Markdown desteklenir · dosya başına en fazla 25 MB
        </span>
      </div>
    </form>
  );
}
