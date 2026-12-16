"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Markdown } from "@/lib/markdown";
import { formatBytes, formatDateTime } from "@/lib/format";
import { isPreviewableImage } from "@/lib/attachment-types";
import type { ChatMessage } from "@/server/queries/chat";
import { createTaskFromMessageAction, deleteMessageAction } from "@/server/actions/chat";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

export function ChatMessageItem({
  message,
  projectId,
  canWrite,
  canDelete,
  onDeleted,
  onError,
}: {
  message: ChatMessage;
  projectId: string;
  canWrite: boolean;
  canDelete: boolean;
  onDeleted: (messageId: string) => void;
  onError: (message: string) => void;
}) {
  const router = useRouter();
  const [creating, startCreate] = useTransition();
  const [deleting, startDelete] = useTransition();
  const pending = creating || deleting;

  const images = message.attachments.filter((file) => isPreviewableImage(file.mimeType));
  const files = message.attachments.filter((file) => !isPreviewableImage(file.mimeType));

  function createTask() {
    startCreate(async () => {
      const result = await createTaskFromMessageAction(message.id);
      if (result.ok) router.push(`/projects/${result.projectId}/tasks/${result.taskId}`);
      else onError(result.error);
    });
  }

  function remove() {
    if (!window.confirm("Bu mesaj silinecek. Onaylıyor musunuz?")) return;
    startDelete(async () => {
      const result = await deleteMessageAction(message.id);
      if (result.ok) onDeleted(message.id);
      else onError(result.error);
    });
  }

  return (
    <li
      id={`m-${message.id}`}
      data-message={message.id}
      className="group flex gap-2 px-4 py-2 target:bg-[var(--color-accent-100)]"
    >
      <Avatar name={message.author.name} src={message.author.avatar} size={30} />
      <div className="min-w-0 flex-1">
        <p className="text-muted flex items-center gap-2 text-xs">
          <span className="font-semibold text-[var(--color-text)]">{message.author.name}</span>
          {formatDateTime(new Date(message.createdAt))}
          {canWrite && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={pending}
              onClick={createTask}
              className="opacity-0 transition group-hover:opacity-100 focus:opacity-100"
              title="Bu mesajdan görev oluştur"
            >
              {creating ? "Oluşturuluyor…" : "Görev oluştur"}
            </Button>
          )}
          {canDelete && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={pending}
              onClick={remove}
              title="Mesajı sil"
            >
              {deleting ? "Siliniyor…" : "Sil"}
            </Button>
          )}
        </p>

        {message.body && <Markdown text={message.body} projectId={projectId} className="mt-0.5" />}

        {images.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-2">
            {images.map((file) => (
              <li key={file.id}>
                <a href={`/api/files/${file.id}`} target="_blank" rel="noreferrer">
                  {/* Ekler oturum gerektiren route handler'dan gelir; next/image kullanilmaz. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/files/${file.id}`}
                    alt={file.fileName}
                    className="h-28 w-28 border border-[var(--color-divider)] object-cover"
                  />
                </a>
              </li>
            ))}
          </ul>
        )}

        {files.length > 0 && (
          <ul className="mt-2 space-y-1">
            {files.map((file) => (
              <li key={file.id} className="text-sm">
                <a
                  href={`/api/files/${file.id}?download=1`}
                  className="underline underline-offset-2 hover:text-[var(--color-accent)]"
                >
                  {file.fileName}
                </a>
                <span className="text-muted ml-2 text-xs">{formatBytes(file.size)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}
