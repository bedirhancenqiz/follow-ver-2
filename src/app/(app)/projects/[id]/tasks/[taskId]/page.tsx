import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { requireProjectMember } from "@/lib/dal";
import { isAdminRole } from "@/lib/roles";
import { refreshMailConfiguredFlag } from "@/lib/mail";
import { parseTaskFilters, taskFiltersToQuery, type SearchParams } from "@/lib/task-filters";
import { parseView, VIEW_COOKIE } from "@/lib/view-preference";
import { loadAddableUsers, loadProjectBoard, loadTask } from "@/server/queries/projects";
import { unreadCountForProject } from "@/server/queries/chat";
import { loadTaskActivity } from "@/server/queries/activity";
import { ProjectView } from "@/components/projects/project-view";
import { TaskPanel } from "@/components/projects/task-panel";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string; taskId: string }>;
}): Promise<Metadata> {
  const { id, taskId } = await params;
  const { project } = await requireProjectMember(id);
  const task = await loadTask(id, taskId);
  return {
    title: task ? `${project.key}-${task.number} ${task.title} — Follow` : "Görev — Follow",
  };
}

export default async function TaskPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; taskId: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const [{ id, taskId }, rawSearchParams, cookieStore] = await Promise.all([
    params,
    searchParams,
    cookies(),
  ]);
  const access = await requireProjectMember(id);
  const filters = parseTaskFilters(rawSearchParams);
  const view =
    parseView(rawSearchParams.view) ?? parseView(cookieStore.get(VIEW_COOKIE)?.value) ?? "board";
  const query = taskFiltersToQuery(filters, view);

  const [board, addableUsers, task, unreadMessages, activity, smtpReady] = await Promise.all([
    loadProjectBoard(id, filters, access.user.id, view),
    access.isOwner ? loadAddableUsers(id) : Promise.resolve([]),
    loadTask(id, taskId),
    unreadCountForProject(access.user.id, id),
    loadTaskActivity(taskId),
    refreshMailConfiguredFlag(),
  ]);
  if (!task) notFound();

  const canEdit = !access.project.isArchived;

  return (
    <ProjectView
      access={access}
      board={board}
      addableUsers={addableUsers}
      query={query}
      view={view}
      unreadMessages={unreadMessages}
      selectedTaskId={task.id}
      smtpReady={smtpReady}
      panel={
        <TaskPanel
          projectId={access.project.id}
          projectKey={access.project.key}
          task={task}
          activity={activity}
          members={board.members}
          teams={board.teams}
          backHref={`/projects/${access.project.id}${query}`}
          canEdit={canEdit}
          canDelete={canEdit && (access.isOwner || task.createdById === access.user.id)}
          currentUserId={access.user.id}
          isAdmin={isAdminRole(access.user.role)}
          isProjectOwner={access.isOwner}
          smtpReady={smtpReady}
        />
      }
    />
  );
}
