import { formatBytes } from "@/lib/format";
import { isPreviewableImage } from "@/lib/attachment-types";
import type { TaskAttachment } from "@/server/queries/projects";
import { deleteAttachmentAction } from "@/server/actions/comments";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";

export function AttachmentList({
  attachments,
  currentUserId,
  isProjectOwner,
  isAdmin,
  commentAuthorId,
  canModify,
}: {
  attachments: TaskAttachment[];
  currentUserId: string;
  isProjectOwner: boolean;
  isAdmin: boolean;
  commentAuthorId?: string;
  canModify: boolean;
}) {
  if (attachments.length === 0) return null;

  const images = attachments.filter((file) => isPreviewableImage(file.mimeType));
  const others = attachments.filter((file) => !isPreviewableImage(file.mimeType));

  const deletable = (file: TaskAttachment) =>
    canModify &&
    (file.uploaderId === currentUserId ||
      commentAuthorId === currentUserId ||
      isProjectOwner ||
      isAdmin);

  return (
    <div className="mt-2 space-y-2">
      {images.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {images.map((file) => (
            <li key={file.id} className="relative">
              <a
                href={`/api/files/${file.id}`}
                target="_blank"
                rel="noreferrer"
                title={file.fileName}
              >
                {/* Ekler oturum gerektiren route handler'dan gelir; next/image kullanilmaz. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/files/${file.id}`}
                  alt={file.fileName}
                  className="h-24 w-24 border border-[var(--color-divider)] object-cover"
                />
              </a>
              {deletable(file) && (
                <form
                  action={deleteAttachmentAction.bind(null, file.id)}
                  className="absolute top-1 right-1"
                >
                  <ConfirmSubmit message={`"${file.fileName}" silinecek.`} variant="secondary">
                    ×
                  </ConfirmSubmit>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}

      {others.length > 0 && (
        <ul className="divide-y divide-[var(--color-divider)] border border-[var(--color-divider)]">
          {others.map((file) => (
            <li key={file.id} className="flex items-center gap-2 px-3 py-2 text-sm">
              <a
                href={`/api/files/${file.id}?download=1`}
                className="min-w-0 flex-1 truncate underline underline-offset-2"
              >
                {file.fileName}
              </a>
              <span className="text-muted shrink-0 text-xs">{formatBytes(file.size)}</span>
              {deletable(file) && (
                <form action={deleteAttachmentAction.bind(null, file.id)}>
                  <ConfirmSubmit message={`"${file.fileName}" silinecek.`} variant="ghost">
                    Sil
                  </ConfirmSubmit>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
