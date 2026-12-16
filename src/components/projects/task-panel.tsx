import Link from "next/link";
import { dueDateInputValue, formatDateTime, formatDueDate, isOverdue } from "@/lib/format";
import { PRIORITY_LABELS, PRIORITY_TONES, STATUS_LABELS, STATUS_TONES } from "@/lib/labels";
import { Markdown } from "@/lib/markdown";
import { avatarUrl } from "@/lib/uploads";
import type { BoardMember, BoardTeam, TaskDetail } from "@/server/queries/projects";
import { deleteTaskAction } from "@/server/actions/tasks";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { TeamChip } from "@/components/ui/team-chip";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import type { ActivityRow } from "@/server/queries/activity";
import { ActivityFeed } from "./activity-feed";
import { AttachmentList } from "./attachment-list";
import { CommentForm } from "./comment-form";
import { CommentList } from "./comment-list";
import { TaskEditForm } from "./task-edit-form";
import { TaskEmailButton } from "./task-email-dialog";
import { TaskFilesForm } from "./task-files-form";
import { TaskQuickFields } from "./task-quick-fields";

export function TaskPanel({
  projectId,
  projectKey,
  task,
  activity,
  members,
  teams,
  backHref,
  canEdit,
  canDelete,
  currentUserId,
  isAdmin,
  isProjectOwner,
  smtpReady,
}: {
  projectId: string;
  projectKey: string;
  task: TaskDetail;
  activity: ActivityRow[];
  members: BoardMember[];
  teams: BoardTeam[];
  backHref: string;
  canEdit: boolean;
  canDelete: boolean;
  currentUserId: string;
  isAdmin: boolean;
  isProjectOwner: boolean;
  smtpReady: boolean;
}) {
  const done = task.status === "DONE" || task.status === "CANCELLED";
  const memberOptions = members
    .filter((member) => member.user.isActive)
    .map((member) => ({ id: member.user.id, name: member.user.name }));

  return (
    <aside className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)] min-[901px]:sticky min-[901px]:top-4 min-[901px]:max-h-[calc(100vh-2rem)] min-[901px]:overflow-y-auto">
      <div className="flex items-center justify-between gap-2">
        <span className="rounded bg-[var(--color-primary-light)] px-2 py-0.5 text-[11px] font-bold tracking-wide text-[var(--color-primary)]">
          {projectKey}-{task.number}
        </span>
        <Link
          href={backHref}
          scroll={false}
          className="text-muted flex h-7 w-7 items-center justify-center rounded-md text-lg transition-colors hover:bg-[var(--color-neutral-100)] hover:text-[var(--color-text)]"
          aria-label="Paneli kapat"
        >
          ×
        </Link>
      </div>

      <h2 className="font-heading mt-1 text-xl font-extrabold">{task.title}</h2>

      {task.team && (
        <div className="mt-2">
          <TeamChip name={task.team.name} color={task.team.color} />
        </div>
      )}

      <div className="mt-4">
        {task.description ? (
          <Markdown text={task.description} projectId={projectId} />
        ) : (
          <p className="text-muted text-sm">Açıklama yok.</p>
        )}
      </div>

      <div className="mt-4 border-t border-[var(--color-divider)] pt-4">
        {canEdit ? (
          <TaskQuickFields
            projectId={projectId}
            members={memberOptions}
            teams={teams}
            values={{
              taskId: task.id,
              title: task.title,
              description: task.description ?? "",
              assigneeId: task.assigneeId ?? "",
              teamId: task.teamId ?? "",
              status: task.status,
              priority: task.priority,
              startDate: dueDateInputValue(task.startDate),
              dueDate: dueDateInputValue(task.dueDate),
              tagIds: task.tags.map(({ tag }) => tag.id),
            }}
          />
        ) : (
          <dl className="flex flex-col gap-2 text-sm">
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
                    variant="soft"
                  />
                  <span>{task.assignee.name}</span>
                </span>
              ) : (
                <span className="text-muted">Atanmamış</span>
              )}
            </Row>
            <Row label="Birim">
              {task.team ? (
                <TeamChip name={task.team.name} color={task.team.color} />
              ) : (
                <span className="text-muted">—</span>
              )}
            </Row>
            <Row label="Bitiş">
              {task.dueDate ? (
                <span
                  className={isOverdue(task.dueDate, done) ? "text-[var(--color-accent-700)]" : ""}
                >
                  {formatDueDate(task.dueDate)}
                </span>
              ) : (
                <span className="text-muted">—</span>
              )}
            </Row>
          </dl>
        )}
      </div>

      <p className="text-muted mt-4 text-xs">
        {task.createdBy.name} oluşturdu · {formatDateTime(task.createdAt)}
        {task.completedAt && ` · Tamamlandı: ${formatDateTime(task.completedAt)}`}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {/* E-posta gonderimi okuma islemidir: arsivli projede de acik (8B). */}
        <TaskEmailButton
          taskId={task.id}
          label={`${projectKey}-${task.number}`}
          members={memberOptions}
          smtpReady={smtpReady}
        />
        {canEdit && (
          <TaskEditForm
            projectId={projectId}
            members={memberOptions}
            teams={teams}
            values={{
              taskId: task.id,
              title: task.title,
              description: task.description ?? "",
              assigneeId: task.assigneeId ?? "",
              teamId: task.teamId ?? "",
              status: task.status,
              priority: task.priority,
              startDate: dueDateInputValue(task.startDate),
              dueDate: dueDateInputValue(task.dueDate),
              tagIds: task.tags.map(({ tag }) => tag.id),
            }}
          />
        )}
        {canEdit && canDelete && (
          <form action={deleteTaskAction.bind(null, task.id)}>
            <ConfirmSubmit message={`"${task.title}" görevi kalıcı olarak silinecek.`}>
              Sil
            </ConfirmSubmit>
          </form>
        )}
      </div>

      <section className="mt-5 border-t border-[var(--color-divider)] pt-4">
        <h3 className="font-heading text-sm font-extrabold">
          Dosyalar{" "}
          <span className="text-muted text-xs font-normal">({task.attachments.length})</span>
        </h3>
        {task.attachments.length === 0 && !canEdit && (
          <p className="text-muted mt-1 text-sm">Dosya yok.</p>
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

      <section className="mt-5 border-t border-[var(--color-divider)] pt-4">
        <h3 className="font-heading mb-3 text-sm font-extrabold">
          Yorumlar <span className="text-muted text-xs font-normal">({task.comments.length})</span>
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
          <div className="mt-4 border-t border-[var(--color-divider)] pt-4">
            <CommentForm taskId={task.id} members={memberOptions} />
          </div>
        )}
      </section>

      <section className="mt-5 border-t border-[var(--color-divider)] pt-4">
        <h3 className="font-heading mb-1 text-sm font-extrabold">Geçmiş</h3>
        <ActivityFeed rows={activity} emptyText="Bu görevde henüz değişiklik yok." />
      </section>
    </aside>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <dt className="text-muted w-20 shrink-0 text-xs">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}
