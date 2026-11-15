import type { TaskPriority, TaskStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { todayUtc, startOfWeekUtc } from "@/lib/format";

/** Kanbanda ve sayimlarda "acik" sayilan durumlar (tamamlanan ve iptal haric). */
export const OPEN_STATUSES: TaskStatus[] = ["TODO", "IN_PROGRESS", "IN_REVIEW"];

/** Sol menudeki "Gorevler" rozeti: kullanicinin uyesi oldugu projelerdeki tum acik gorevler. */
export async function countOpenTasksForMember(userId: string): Promise<number> {
  return prisma.task.count({
    where: {
      status: { in: OPEN_STATUSES },
      project: { isArchived: false, members: { some: { userId } } },
    },
  });
}

export type DashboardTask = {
  id: string;
  number: number;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: Date | null;
  project: { id: string; key: string; name: string };
};

const TASK_SELECT = {
  id: true,
  number: true,
  title: true,
  status: true,
  priority: true,
  dueDate: true,
  project: { select: { id: true, key: true, name: true } },
} as const;

/** Bugunun sonu (UTC): "bugun biten" karsilastirmalari gun bazinda yapilir. */
function endOfToday(): Date {
  const day = todayUtc();
  return new Date(day.getTime() + 24 * 60 * 60 * 1000 - 1);
}

function endOfWeek(): Date {
  const day = todayUtc();
  return new Date(day.getTime() + 7 * 24 * 60 * 60 * 1000 - 1);
}

export type MyTasks = {
  /** Bana atanmis acik gorevler, bitis tarihine gore (tarihsizler sonda). */
  open: DashboardTask[];
  overdue: DashboardTask[];
  dueToday: DashboardTask[];
  dueThisWeek: DashboardTask[];
};

/**
 * Dashboard'un "bana atanan" bloklari. Arsivlenmis projeler disarida birakilir;
 * kullanici zaten yalnizca uyesi oldugu projelerin gorevlerini gorur.
 */
export async function loadMyTasks(userId: string): Promise<MyTasks> {
  const tasks = await prisma.task.findMany({
    where: {
      // Bana atanan + kimseye atanmamis ama uyesi oldugum birime verilmis isler.
      OR: [{ assigneeId: userId }, { assigneeId: null, team: { members: { some: { userId } } } }],
      status: { in: OPEN_STATUSES },
      project: { isArchived: false, members: { some: { userId } } },
    },
    orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { priority: "asc" }],
    select: TASK_SELECT,
  });

  const today = endOfToday();
  const startOfToday = todayUtc();
  const week = endOfWeek();

  return {
    open: tasks,
    overdue: tasks.filter((task) => task.dueDate !== null && task.dueDate < startOfToday),
    dueToday: tasks.filter(
      (task) => task.dueDate !== null && task.dueDate >= startOfToday && task.dueDate <= today,
    ),
    dueThisWeek: tasks.filter(
      (task) => task.dueDate !== null && task.dueDate > today && task.dueDate <= week,
    ),
  };
}

export type WorkloadRow = { userId: string; name: string; open: number; overdue: number };

/**
 * Kisi basi acik is sayisi. Proje sahibi kendi projelerini, yonetici tumunu gorur;
 * bu ayrimi cagiran yapar, burada yalnizca verilen proje kumesi sayilir.
 */
export async function loadWorkload(projectIds: string[]): Promise<WorkloadRow[]> {
  if (projectIds.length === 0) return [];

  const tasks = await prisma.task.findMany({
    where: {
      projectId: { in: projectIds },
      status: { in: OPEN_STATUSES },
      assigneeId: { not: null },
    },
    select: {
      assigneeId: true,
      dueDate: true,
      assignee: { select: { name: true } },
    },
  });

  const startOfToday = todayUtc();
  const byUser = new Map<string, WorkloadRow>();
  for (const task of tasks) {
    if (!task.assigneeId || !task.assignee) continue;
    const row = byUser.get(task.assigneeId) ?? {
      userId: task.assigneeId,
      name: task.assignee.name,
      open: 0,
      overdue: 0,
    };
    row.open += 1;
    if (task.dueDate && task.dueDate < startOfToday) row.overdue += 1;
    byUser.set(task.assigneeId, row);
  }

  return [...byUser.values()].sort((a, b) => b.open - a.open || a.name.localeCompare(b.name, "tr"));
}

/** Kullanicinin sahip oldugu projeler (workload bloguna kimin bakabilecegini belirler). */
export async function loadOwnedProjectIds(userId: string): Promise<string[]> {
  const rows = await prisma.projectMember.findMany({
    where: { userId, role: "OWNER", project: { isArchived: false } },
    select: { projectId: true },
  });
  return rows.map((row) => row.projectId);
}

/** Kullanicinin uyesi oldugu (herhangi bir rolde) tum aktif projeler. */
export async function loadMemberProjectIds(userId: string): Promise<string[]> {
  const rows = await prisma.projectMember.findMany({
    where: { userId, project: { isArchived: false } },
    select: { projectId: true },
  });
  return rows.map((row) => row.projectId);
}

export type WorkspaceStats = {
  open: number;
  dueToday: number;
  overdue: number;
  doneThisWeek: number;
};

/** Panel ustundeki 4 istatistik: kullanicinin uyesi oldugu projelerin tumunde (SPEC.md §5.2). */
export async function loadWorkspaceStats(
  projectIds: string[],
  weekStart: Date,
): Promise<WorkspaceStats> {
  if (projectIds.length === 0) return { open: 0, dueToday: 0, overdue: 0, doneThisWeek: 0 };

  const startOfToday = todayUtc();
  const endToday = endOfToday();
  const where = { projectId: { in: projectIds } };

  const [open, dueToday, overdue, doneThisWeek] = await Promise.all([
    prisma.task.count({ where: { ...where, status: { in: OPEN_STATUSES } } }),
    prisma.task.count({
      where: {
        ...where,
        status: { in: OPEN_STATUSES },
        dueDate: { gte: startOfToday, lte: endToday },
      },
    }),
    prisma.task.count({
      where: { ...where, status: { in: OPEN_STATUSES }, dueDate: { lt: startOfToday } },
    }),
    prisma.task.count({
      where: { ...where, status: "DONE", completedAt: { gte: weekStart } },
    }),
  ]);

  return { open, dueToday, overdue, doneThisWeek };
}

/** "Bana atanan gorevler": acik gorevlerden bana atanan VEYA acil VEYA termini <=3 gun olanlar (ilk 6). */
export async function loadPanelHighlights(
  projectIds: string[],
  userId: string,
): Promise<DashboardTask[]> {
  if (projectIds.length === 0) return [];
  const soon = new Date(todayUtc().getTime() + 3 * 24 * 60 * 60 * 1000);

  return prisma.task.findMany({
    where: {
      projectId: { in: projectIds },
      status: { in: OPEN_STATUSES },
      OR: [
        { assigneeId: userId },
        { assigneeId: null, team: { members: { some: { userId } } } },
        { priority: "URGENT" },
        { dueDate: { lte: soon } },
      ],
    },
    orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { priority: "asc" }],
    take: 6,
    select: TASK_SELECT,
  });
}

export type ProjectProgressRow = {
  id: string;
  key: string;
  name: string;
  total: number;
  done: number;
};

/** Panel > "Proje ilerlemesi": kullanicinin uyesi oldugu projelerde tamamlanma durumu. */
export async function loadMemberProjectProgress(
  projectIds: string[],
): Promise<ProjectProgressRow[]> {
  if (projectIds.length === 0) return [];

  const [projects, doneCounts] = await Promise.all([
    prisma.project.findMany({
      where: { id: { in: projectIds } },
      orderBy: { name: "asc" },
      select: { id: true, key: true, name: true, _count: { select: { tasks: true } } },
    }),
    prisma.task.groupBy({
      by: ["projectId"],
      where: { projectId: { in: projectIds }, status: "DONE" },
      _count: { _all: true },
    }),
  ]);

  const doneByProject = new Map(doneCounts.map((row) => [row.projectId, row._count._all]));
  return projects.map((project) => ({
    id: project.id,
    key: project.key,
    name: project.name,
    total: project._count.tasks,
    done: doneByProject.get(project.id) ?? 0,
  }));
}

export type WeeklyCompletedRow = { weekStart: Date; count: number };

/** Raporlar > "Haftalik tamamlanan gorev" (SPEC.md §5.6): son N hafta, Pazartesi baslangicli. */
export async function loadWeeklyCompletedCounts(weeks = 6): Promise<WeeklyCompletedRow[]> {
  const currentWeekStart = startOfWeekUtc();
  const since = new Date(currentWeekStart.getTime() - (weeks - 1) * 7 * 24 * 60 * 60 * 1000);

  const tasks = await prisma.task.findMany({
    where: { status: "DONE", completedAt: { gte: since } },
    select: { completedAt: true },
  });

  const counts = new Array<number>(weeks).fill(0);
  for (const task of tasks) {
    if (!task.completedAt) continue;
    const weekIndex = Math.floor(
      (task.completedAt.getTime() - since.getTime()) / (7 * 24 * 60 * 60 * 1000),
    );
    if (weekIndex >= 0 && weekIndex < weeks) counts[weekIndex]++;
  }

  return counts.map((count, index) => ({
    weekStart: new Date(since.getTime() + index * 7 * 24 * 60 * 60 * 1000),
    count,
  }));
}

export type ProjectReportRow = {
  id: string;
  key: string;
  name: string;
  total: number;
  byStatus: Record<TaskStatus, number>;
  late: number;
  completionRate: number;
};

/**
 * Yonetici raporu: proje bazinda durum dagilimi ve tamamlanma orani.
 * Oran hesabinda iptal edilenler paydadan dusulur (tamamlanmasi beklenmeyen is).
 */
export async function loadProjectReport(): Promise<ProjectReportRow[]> {
  const startOfToday = todayUtc();
  const [projects, grouped, overdue] = await Promise.all([
    prisma.project.findMany({
      where: { isArchived: false },
      orderBy: { key: "asc" },
      select: { id: true, key: true, name: true },
    }),
    prisma.task.groupBy({
      by: ["projectId", "status"],
      _count: { _all: true },
    }),
    prisma.task.groupBy({
      by: ["projectId"],
      where: { status: { in: OPEN_STATUSES }, dueDate: { lt: startOfToday } },
      _count: { _all: true },
    }),
  ]);

  const empty = (): Record<TaskStatus, number> => ({
    TODO: 0,
    IN_PROGRESS: 0,
    IN_REVIEW: 0,
    DONE: 0,
    CANCELLED: 0,
  });
  const lateByProject = new Map(overdue.map((row) => [row.projectId, row._count._all]));

  return projects.map((project) => {
    const byStatus = empty();
    for (const row of grouped) {
      if (row.projectId === project.id) byStatus[row.status] = row._count._all;
    }
    const total = Object.values(byStatus).reduce((sum, value) => sum + value, 0);
    const countable = total - byStatus.CANCELLED;
    return {
      ...project,
      total,
      byStatus,
      late: lateByProject.get(project.id) ?? 0,
      completionRate: countable > 0 ? Math.round((byStatus.DONE / countable) * 100) : 0,
    };
  });
}
