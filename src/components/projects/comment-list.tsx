import { formatDateTime } from "@/lib/format";
import { Markdown } from "@/lib/markdown";
import { avatarUrl } from "@/lib/uploads";
import type { TaskComment } from "@/server/queries/projects";
import { deleteCommentAction } from "@/server/actions/comments";
import { Avatar } from "@/components/ui/avatar";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { AttachmentList } from "./attachment-list";
import { CommentEditForm } from "./comment-edit-form";

export function CommentList({
  comments,
  projectId,
  members,
  currentUserId,
  isAdmin,
  isProjectOwner,
  canModify,
}: {
  comments: TaskComment[];
  projectId: string;
  members: { id: string; name: string }[];
  currentUserId: string;
  isAdmin: boolean;
  isProjectOwner: boolean;
  canModify: boolean;
}) {
  if (comments.length === 0) {
    return <p className="text-muted text-sm">Henüz yorum yok.</p>;
  }

  return (
    <ul className="flex flex-col gap-4">
      {comments.map((comment) => {
        // Yorumu yalnizca sahibi veya yonetici degistirebilir.
        const mine = comment.authorId === currentUserId || isAdmin;
        return (
          <li key={comment.id} className="flex gap-2">
            <Avatar
              name={comment.author.name}
              src={avatarUrl(comment.author.avatarPath)}
              size={28}
              variant="ink"
            />
            <div className="min-w-0 flex-1">
              <p className="text-muted text-xs">
                <span className="font-semibold">{comment.author.name}</span>{" "}
                {formatDateTime(comment.createdAt)}
                {comment.editedAt && " · düzenlendi"}
              </p>

              {comment.body && (
                <Markdown text={comment.body} projectId={projectId} className="mt-1" />
              )}

              <AttachmentList
                attachments={comment.attachments}
                currentUserId={currentUserId}
                isProjectOwner={isProjectOwner}
                isAdmin={isAdmin}
                commentAuthorId={comment.authorId}
                canModify={canModify}
              />

              {canModify && mine && (
                <div className="mt-1 flex items-center gap-1">
                  <CommentEditForm
                    key={`${comment.id}-${comment.editedAt?.getTime() ?? 0}`}
                    commentId={comment.id}
                    body={comment.body}
                    members={members}
                  />
                  <form action={deleteCommentAction.bind(null, comment.id)}>
                    <ConfirmSubmit
                      variant="ghost"
                      message="Yorum ve ekleri kalıcı olarak silinecek."
                    >
                      Sil
                    </ConfirmSubmit>
                  </form>
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
