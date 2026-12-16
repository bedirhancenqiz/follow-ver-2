import type { Metadata } from "next";
import { cookies } from "next/headers";
import { requireProjectMember } from "@/lib/dal";
import { parseTaskFilters, taskFiltersToQuery, type SearchParams } from "@/lib/task-filters";
import { parseView, VIEW_COOKIE } from "@/lib/view-preference";
import { loadAddableUsers, loadProjectBoard } from "@/server/queries/projects";
import { unreadCountForProject } from "@/server/queries/chat";
import { ProjectView } from "@/components/projects/project-view";
import { refreshMailConfiguredFlag } from "@/lib/mail";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const { project } = await requireProjectMember(id);
  return { title: `${project.name} — Follow` };
}

export default async function ProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const [{ id }, rawSearchParams, cookieStore] = await Promise.all([
    params,
    searchParams,
    cookies(),
  ]);
  const access = await requireProjectMember(id);
  const filters = parseTaskFilters(rawSearchParams);
  // Gorunum once URL'den, yoksa kullanicinin cookie'deki tercihinden gelir.
  const view =
    parseView(rawSearchParams.view) ?? parseView(cookieStore.get(VIEW_COOKIE)?.value) ?? "board";

  const [board, addableUsers, unreadMessages, smtpReady] = await Promise.all([
    loadProjectBoard(id, filters, access.user.id, view),
    access.isOwner ? loadAddableUsers(id) : Promise.resolve([]),
    unreadCountForProject(access.user.id, id),
    refreshMailConfiguredFlag(),
  ]);

  return (
    <ProjectView
      access={access}
      board={board}
      addableUsers={addableUsers}
      query={taskFiltersToQuery(filters, view)}
      view={view}
      unreadMessages={unreadMessages}
      openNewTask={rawSearchParams.new === "1"}
      smtpReady={smtpReady}
    />
  );
}
