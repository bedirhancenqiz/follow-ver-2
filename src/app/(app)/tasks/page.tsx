import type { Metadata } from "next";
import { cookies } from "next/headers";
import { requireUser } from "@/lib/dal";
import { avatarUrl } from "@/lib/uploads";
import { PRIORITY_LABELS } from "@/lib/labels";
import { parseView, VIEW_COOKIE } from "@/lib/view-preference";
import type { SearchParams } from "@/lib/task-filters";
import { loadMemberProjectIds } from "@/server/queries/dashboard";
import { loadMemberProjectsBasic } from "@/server/queries/projects";
import { loadTeamOptions } from "@/server/queries/teams";
import {
  loadWorkspaceMembers,
  loadWorkspaceTasks,
  parseWorkspaceFilters,
} from "@/server/queries/workspace";
import { ViewToggle } from "@/components/projects/view-toggle";
import { WorkspaceFilterBar } from "@/components/projects/workspace-filter-bar";
import {
  WorkspaceTaskBoard,
  type WorkspaceTaskCard,
} from "@/components/projects/workspace-task-board";
import { WorkspaceTaskList } from "@/components/projects/workspace-task-list";
import { NewTaskProjectPicker } from "@/components/projects/new-task-project-picker";

export const metadata: Metadata = { title: "Görevler — Follow" };

export default async function TasksPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [user, rawSearchParams, cookieStore] = await Promise.all([
    requireUser(),
    searchParams,
    cookies(),
  ]);
  const filters = parseWorkspaceFilters(rawSearchParams);
  // SPEC.md §7: Gorevler gorunumunun varsayilani Pano; URL once, sonra cookie'deki tercih gecerli.
  const view =
    parseView(rawSearchParams.view) ?? parseView(cookieStore.get(VIEW_COOKIE)?.value) ?? "board";

  const projectIds = await loadMemberProjectIds(user.id);
  const [tasksRaw, members, projects, teams] = await Promise.all([
    loadWorkspaceTasks(user.id, projectIds, filters),
    loadWorkspaceMembers(projectIds),
    loadMemberProjectsBasic(user.id),
    loadTeamOptions(),
  ]);

  const tasks: WorkspaceTaskCard[] = tasksRaw.map((task) => ({
    id: task.id,
    number: task.number,
    title: task.title,
    status: task.status,
    priority: task.priority,
    dueDate: task.dueDate,
    project: task.project,
    assignee: task.assignee
      ? { name: task.assignee.name, avatar: avatarUrl(task.assignee.avatarPath) }
      : null,
    team: task.team,
  }));

  const activeFilterLabels = [
    filters.project ? (projects.find((p) => p.id === filters.project)?.name ?? null) : null,
    filters.assignee === "me"
      ? "Bana atanan"
      : filters.assignee === "none"
        ? "Atanmamış"
        : (members.find((m) => m.id === filters.assignee)?.name ?? null),
    filters.priority ? PRIORITY_LABELS[filters.priority] : null,
    filters.team === "mine"
      ? "Birimlerim"
      : filters.team === "none"
        ? "Birimsiz"
        : (teams.find((t) => t.id === filters.team)?.name ?? null),
  ].filter((label): label is string => Boolean(label));
  const kicker =
    (activeFilterLabels.length ? `${activeFilterLabels.join(" · ")} — ` : "") +
    `${tasks.length} görev`;

  return (
    <div className="flex flex-col">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-border)] pb-5">
        <div>
          <div className="mb-1 text-[11px] font-bold tracking-[0.12em] text-[var(--color-primary)] uppercase">
            {kicker}
          </div>
          <h1 className="font-heading text-3xl leading-tight font-extrabold tracking-tight min-[901px]:text-[34px]">
            Görevler
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <ViewToggle view={view} />
          <NewTaskProjectPicker
            projects={projects}
            triggerClassName="font-heading inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-bold text-white shadow-xs transition-colors hover:bg-[var(--color-primary-hover)]"
            openByDefault={rawSearchParams.new === "1"}
          />
        </div>
      </header>

      <WorkspaceFilterBar projects={projects} members={members} teams={teams} />

      <div className="pt-4">
        {view === "board" ? (
          <WorkspaceTaskBoard tasks={tasks} />
        ) : (
          <WorkspaceTaskList tasks={tasks} />
        )}
      </div>
    </div>
  );
}
