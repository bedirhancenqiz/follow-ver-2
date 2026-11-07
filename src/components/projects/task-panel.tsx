import Link from "next/link";
import { dueDateInputValue, formatDateTime, formatDueDate, isOverdue } from "@/lib/format";
import { PRIORITY_LABELS, PRIORITY_TONES, STATUS_LABELS, STATUS_TONES } from "@/lib/labels";
import { Markdown } from "@/lib/markdown";
import { avatarUrl } from "@/lib/uploads";
import type { BoardMember, BoardTag, TaskDetail } from "@/server/queries/projects";
import { deleteTaskAction } from "@/server/actions/tasks";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import type { ActivityRow } from "@/server/queries/activity";
import { ActivityFeed } from "./activity-feed";
import { AttachmentList } from "./attachment-list";
import { CommentForm } from "./comment-form";
import { CommentList } from "./comment-list";
import { TagChip } from "./tag-chip";
import { TaskEditForm } from "./task-edit-form";
import { TaskFilesForm } from "./task-files-form";

export function TaskPanel({
  projectId,
  projectKey,
  task,
  activity,
  members,
  tags,
  backHref,
  canEdit,
  canDelete,
  currentUserId,
  isAdmin,
  isProjectOwner,
}: {
  projectId: string;
  projectKey: string;
  task: TaskDetail;
  activity: ActivityRow[];
  members: BoardMember[];
  tags: BoardTag[];
  backHref: string;
  canEdit: boolean;
  canDelete: boolean;
  currentUserId: string;
  isAdmin: boolean;
  isProjectOwner: boolean;
}) {
  const done = task.status === "DONE" || task.status === "CANCELLED";
  const memberOptions = members
    .filter((member) => member.user.isActive)
    .map((member) => ({ id: member.user.id, name: member.user.name }));

  return (
    <aside className="rounded-xl border border-zinc-200 bg-white p-5 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-xs text-zinc-500">
          {projectKey}-{task.number}
        </span>
        <Link
          href={backHref}
          scroll={false}
          className="rounded px-2 py-1 text-sm text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
          aria-label="Paneli kapat"
        >
          ×
        </Link>
      </div>

      <h2 className="mt-1 text-lg font-semibold text-zinc-900">{task.title}</h2>

      <dl className="mt-4 space-y-2 text-sm">
        <Row label="Durum">
          <Badge tone={STATUS_TONES[task.status]}>{STATUS_LABELS[task.status]}</Badge>
        </Row>
        <Row label="Öncelik">
          <Badge tone={PRIORITY_TONES[task.priority]}>{PRIORITY_LABELS[task.priority]}</Badge>
        </Row>
        <Row label="Atanan">
          {task.assignee ? (
            <span className="flex items-center gap-2">
              <Avatar
                name={task.assignee.name}
                src={avatarUrl(task.assignee.avatarPath)}
                size={22}
              />
              <span className="text-zinc-700">{task.assignee.name}</span>
            </span>
          ) : (
            <span className="text-zinc-400">Atanmamış</span>
          )}
        </Row>
        <Row label="Bitiş">
          {task.dueDate ? (
            <span
              className={
                isOverdue(task.dueDate, done) ? "font-medium text-red-600" : "text-zinc-700"
              }
            >
              {formatDueDate(task.dueDate)}
            </span>
          ) : (
            <span className="text-zinc-400">—</span>
          )}
        </Row>
        <Row label="Etiketler">
          {task.tags.length > 0 ? (
            <span className="flex flex-wrap gap-1">
              {task.tags.map(({ tag }) => (
                <TagChip key={tag.id} name={tag.name} color={tag.color} />
              ))}
            </span>
          ) : (
            <span className="text-zinc-400">—</span>
          )}
        </Row>
      </dl>

      <div className="mt-4 border-t border-zinc-100 pt-4">
        {task.description ? (
          <Markdown text={task.description} projectId={projectId} />
        ) : (
          <p className="text-sm text-zinc-400">Açıklama yok.</p>
        )}
      </div>

      <p className="mt-4 text-xs text-zinc-500">
        {task.createdBy.name} oluşturdu · {formatDateTime(task.createdAt)}
        {task.completedAt && ` · Tamamlandı: ${formatDateTime(task.completedAt)}`}
      </p>

      {canEdit && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <TaskEditForm
            projectId={projectId}
            members={memberOptions}
            tags={tags}
            values={{
              taskId: task.id,
              title: task.title,
              description: task.description ?? "",
              assigneeId: task.assigneeId ?? "",
              status: task.status,
              priority: task.priority,
              startDate: dueDateInputValue(task.startDate),
              dueDate: dueDateInputValue(task.dueDate),
              tagIds: task.tags.map(({ tag }) => tag.id),
            }}
          />
          {canDelete && (
            <form action={deleteTaskAction.bind(null, task.id)}>
              <ConfirmSubmit message={`"${task.title}" görevi kalıcı olarak silinecek.`}>
                Sil
              </ConfirmSubmit>
            </form>
          )}
        </div>
      )}

      <section className="mt-5 border-t border-zinc-100 pt-4">
        <h3 className="text-sm font-medium text-zinc-900">
          Dosyalar{" "}
          <span className="text-xs font-normal text-zinc-500">({task.attachments.length})</span>
        </h3>
        {task.attachments.length === 0 && !canEdit && (
          <p className="mt-1 text-sm text-zinc-400">Dosya yok.</p>
        )}
        <AttachmentList
          attachments={task.attachments}
          currentUserId={currentUserId}
          isProjectOwner={isProjectOwner}
          isAdmin={isAdmin}
          canModify={canEdit}
        />
        {canEdit && <TaskFilesForm taskId={task.id} />}
      </section>

      <section className="mt-5 border-t border-zinc-100 pt-4">
        <h3 className="mb-3 text-sm font-medium text-zinc-900">
          Yorumlar{" "}
          <span className="text-xs font-normal text-zinc-500">({task.comments.length})</span>
        </h3>
        <CommentList
          comments={task.comments}
          projectId={projectId}
          members={memberOptions}
          currentUserId={currentUserId}
          isAdmin={isAdmin}
          isProjectOwner={isProjectOwner}
          canModify={canEdit}
        />
        {canEdit && (
          <div className="mt-4 border-t border-zinc-100 pt-4">
            <CommentForm taskId={task.id} members={memberOptions} />
          </div>
        )}
      </section>

      <section className="mt-5 border-t border-zinc-100 pt-4">
        <h3 className="mb-1 text-sm font-medium text-zinc-900">Geçmiş</h3>
        <ActivityFeed rows={activity} emptyText="Bu görevde henüz değişiklik yok." />
      </section>
    </aside>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <dt className="w-20 shrink-0 text-xs text-zinc-500">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}
