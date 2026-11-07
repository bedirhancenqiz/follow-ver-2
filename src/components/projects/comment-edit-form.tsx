"use client";

import { useActionState, useState } from "react";
import { updateCommentAction, type CommentState } from "@/server/actions/comments";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { MentionTextarea } from "./mention-textarea";

export function CommentEditForm({
  commentId,
  body,
  members,
}: {
  commentId: string;
  body: string;
  members: { id: string; name: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<CommentState, FormData>(updateCommentAction, {});

  if (!open) {
    return (
      <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(true)}>
        Düzenle
      </Button>
    );
  }

  return (
    <form action={action} className="mt-2 space-y-2">
      <input type="hidden" name="commentId" value={commentId} />
      <div key={state.stamp ?? 0}>
        <MentionTextarea
          id={`comment-edit-${commentId}`}
          name="body"
          members={members}
          defaultValue={state.body ?? body}
        />
      </div>
      {state.error && <Alert kind="error">{state.error}</Alert>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Kaydediliyor…" : "Kaydet"}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
          Vazgeç
        </Button>
      </div>
    </form>
  );
}
