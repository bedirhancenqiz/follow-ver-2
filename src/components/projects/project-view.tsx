import type { ProjectAccess } from "@/lib/dal";
import { formatDueDate, isOverdue } from "@/lib/format";
import { isMailConfigured } from "@/lib/mail";
import { avatarUrl } from "@/lib/uploads";
import { isBoardStatus, type ProjectView as ViewMode } from "@/lib/view-preference";
import type { BoardData } from "@/server/queries/projects";
import { TaskBoard, type BoardCard, type BoardColumns } from "./task-board";
import { ViewToggle } from "./view-toggle";
import { ProjectHeader } from "./project-header";
import { ProjectRealtime } from "./project-realtime";
import { MembersCard } from "./members-card";
import { TagsCard } from "./tags-card";
import { NewTaskForm } from "./new-task-form";
import { TaskFilterBar } from "./task-filter-bar";
import { TaskList, type ListRow } from "./task-list";

/** /projects/[id] ve /projects/[id]/tasks/[taskId] ayni govdeyi paylasir; ikincisinde yan panel dolar. */
export function ProjectView({
  access,
  board,
  addableUsers,
  query,
  view,
  selectedTaskId,
  unreadMessages,
  panel,
  openNewTask = false,
}: {
  access: ProjectAccess;
  board: BoardData;
  addableUsers: { id: string; name: string; email: string }[];
  query: string;
  view: ViewMode;
  selectedTaskId?: string;
  unreadMessages: number;
  panel?: React.ReactNode;
  /** Sol menu veya proje secicisinden "?new=1" ile gelindiginde formu acik baslatir. */
  openNewTask?: boolean;
}) {
  const { project, isOwner } = access;
  const memberOptions = board.members
    .filter((member) => member.user.isActive)
    .map((member) => ({ id: member.user.id, name: member.user.name }));

  return (
    <div className="flex flex-col gap-6">
      <ProjectHeader project={project} isOwner={isOwner} unreadMessages={unreadMessages} />
      <ProjectRealtime projectId={project.id} currentUserId={access.user.id} />

      <div className="grid gap-6 min-[901px]:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-muted text-sm">
              {board.tasks.length} görev gösteriliyor
              {board.tasks.length !== board.totalTasks && ` (toplam ${board.totalTasks})`}
            </p>
            <div className="flex items-center gap-2">
              <ViewToggle view={view} />
              {!project.isArchived && (
                <NewTaskForm
                  projectId={project.id}
                  members={memberOptions}
                  tags={board.tags}
                  openByDefault={openNewTask}
                />
              )}
            </div>
          </div>

          <TaskFilterBar members={memberOptions} tags={board.tags} />

          {view === "board" ? (
            <TaskBoard
              projectId={project.id}
              projectKey={project.key}
              query={query}
              selectedTaskId={selectedTaskId}
              columns={toColumns(board.tasks)}
              version={boardVersion(board.tasks)}
              readOnly={project.isArchived}
            />
          ) : (
            <TaskList
              tasks={toListRows(board.tasks)}
              projectId={project.id}
              projectKey={project.key}
              query={query}
              selectedTaskId={selectedTaskId}
              totalTasks={board.totalTasks}
              members={memberOptions}
              smtpReady={isMailConfigured()}
            />
          )}
        </div>

        <div className="space-y-6">
          {panel}
          <MembersCard
            projectId={project.id}
            members={board.members}
            isOwner={isOwner}
            addableUsers={addableUsers}
          />
          <TagsCard projectId={project.id} tags={board.tags} isOwner={isOwner} />
        </div>
      </div>
    </div>
  );
}

/** Kanban kartlarinin veri hazirligi sunucuda yapilir (tarih bicimi, avatar adresi). */
function toColumns(tasks: BoardData["tasks"]): BoardColumns {
  const columns: BoardColumns = { TODO: [], IN_PROGRESS: [], IN_REVIEW: [], DONE: [] };

  for (const task of tasks) {
    if (!isBoardStatus(task.status)) continue;
    const card: BoardCard = {
      id: task.id,
      number: task.number,
      title: task.title,
      status: task.status,
      priority: task.priority,
      dueLabel: task.dueDate ? formatDueDate(task.dueDate) : null,
      overdue: isOverdue(task.dueDate, task.status === "DONE"),
      assignee: task.assignee
        ? { name: task.assignee.name, avatar: avatarUrl(task.assignee.avatarPath) }
        : null,
      tags: task.tags.map(({ tag }) => ({ id: tag.id, name: tag.name, color: tag.color })),
    };
    columns[task.status].push(card);
  }

  return columns;
}

/** Liste satirlarinin veri hazirligi sunucuda yapilir (avatar adresi dahil). */
function toListRows(tasks: BoardData["tasks"]): ListRow[] {
  return tasks.map((task) => ({
    id: task.id,
    number: task.number,
    title: task.title,
    status: task.status,
    priority: task.priority,
    dueDate: task.dueDate,
    assignee: task.assignee
      ? { name: task.assignee.name, avatar: avatarUrl(task.assignee.avatarPath) }
      : null,
    tags: task.tags.map(({ tag }) => ({ id: tag.id, name: tag.name, color: tag.color })),
  }));
}

/** Panonun sunucu surumu: gorev degistiginde (updatedAt) istemci state'i tazelenir. */
function boardVersion(tasks: BoardData["tasks"]): string {
  return tasks.map((task) => `${task.id}:${task.updatedAt.getTime()}`).join("|");
}
