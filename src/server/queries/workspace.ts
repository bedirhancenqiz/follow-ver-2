import type { Prisma, TaskPriority, TaskStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { teamWhere } from "@/lib/task-filters";

/** "Görevler" (SPEC.md §5.3) ve "Takvim"/"Ekip" için proje-üstü görünüm: kullanıcının üyesi
 *  olduğu tüm projelerdeki görevler, Proje filtresi artık anlamlı (tek projeye sabit değil). */
export type WorkspaceTask = {
  id: string;
  number: number;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  startDate: Date | null;
  dueDate: Date | null;
  project: { id: string; key: string; name: string };
  assignee: { id: string; name: string; avatarPath: string | null } | null;
  team: { id: string; name: string; color: string } | null;
};

export type WorkspaceFilters = {
  q: string;
  /** "" = tumu, aksi halde proje id'si */
  project: string;
  /** "" = tumu, "me", "none" veya kullanici id'si */
  assignee: string;
  priority: TaskPriority | "";
  /** "" = tumu, "mine" = birimlerim, "none" = birimsiz, aksi halde birim id'si */
  team: string;
};

export const EMPTY_WORKSPACE_FILTERS: WorkspaceFilters = {
  q: "",
  project: "",
  assignee: "",
  priority: "",
  team: "",
};

export function parseWorkspaceFilters(
  searchParams: Record<string, string | string[] | undefined>,
): WorkspaceFilters {
  const single = (v: string | string[] | undefined) =>
    Array.isArray(v) ? (v[0] ?? "") : (v ?? "");
  const priority = single(searchParams.priority);
  const priorities: TaskPriority[] = ["LOW", "MEDIUM", "HIGH", "URGENT"];
  return {
    q: single(searchParams.q).slice(0, 80),
    project: single(searchParams.project).slice(0, 40),
    assignee: single(searchParams.assignee).slice(0, 40),
    priority: priorities.includes(priority as TaskPriority) ? (priority as TaskPriority) : "",
    team: single(searchParams.team).slice(0, 40),
  };
}

const TASK_SELECT = {
  id: true,
  number: true,
  title: true,
  status: true,
  priority: true,
  startDate: true,
  dueDate: true,
  project: { select: { id: true, key: true, name: true } },
  assignee: { select: { id: true, name: true, avatarPath: true } },
  team: { select: { id: true, name: true, color: true } },
} as const;

function workspaceWhere(
  projectIds: string[],
  filters: WorkspaceFilters,
  userId: string,
): Prisma.TaskWhereInput {
  // Proje filtresi uyelik kapsamini yalnizca DARALTIR: uye olunmayan bir proje id'si
  // verilirse bos kume doner (aksi halde URL'deki ?project= ile yabanci projenin gorevleri sizardi).
  const scope = filters.project ? projectIds.filter((id) => id === filters.project) : projectIds;
  const where: Prisma.TaskWhereInput = { projectId: { in: scope } };

  if (filters.assignee === "none") where.assigneeId = null;
  else if (filters.assignee === "me") where.assigneeId = userId;
  else if (filters.assignee) where.assigneeId = filters.assignee;

  if (filters.priority) where.priority = filters.priority;

  // Birim filtresi kapsami genisletmez: projectId kosulu yukarida sabit kalir.
  Object.assign(where, teamWhere(filters.team, userId));

  if (filters.q) {
    const q = filters.q.trim();
    const asNumber = Number(q.replace(/\D/g, ""));
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      ...(q.replace(/\D/g, "") && Number.isFinite(asNumber) ? [{ number: asNumber }] : []),
    ];
  }

  return where;
}

/** Tum uyelik projelerindeki gorevler (CANCELLED dahil; pano CANCELLED'i zaten gostermez). */
export async function loadWorkspaceTasks(
  userId: string,
  projectIds: string[],
  filters: WorkspaceFilters,
): Promise<WorkspaceTask[]> {
  if (projectIds.length === 0) return [];
  return prisma.task.findMany({
    where: workspaceWhere(projectIds, filters, userId),
    orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { priority: "desc" }],
    select: TASK_SELECT,
  });
}

/** Atanan filtresindeki secenekler: uyelik projelerindeki tum aktif kullanicilarin birlesimi. */
export async function loadWorkspaceMembers(
  projectIds: string[],
): Promise<{ id: string; name: string }[]> {
  if (projectIds.length === 0) return [];
  const rows = await prisma.projectMember.findMany({
    where: { projectId: { in: projectIds }, user: { isActive: true } },
    select: { user: { select: { id: true, name: true } } },
    distinct: ["userId"],
  });
  const byId = new Map(rows.map((row) => [row.user.id, row.user.name]));
  return [...byId.entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, "tr"));
}
