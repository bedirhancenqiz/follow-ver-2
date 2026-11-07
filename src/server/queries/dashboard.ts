import type { TaskPriority, TaskStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { todayUtc } from "@/lib/format";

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
      assigneeId: userId,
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

export type ProjectReportRow = {
  id: string;
  key: string;
  name: string;
  total: number;
  byStatus: Record<TaskStatus, number>;
  completionRate: number;
};

/**
 * Yonetici raporu: proje bazinda durum dagilimi ve tamamlanma orani.
 * Oran hesabinda iptal edilenler paydadan dusulur (tamamlanmasi beklenmeyen is).
 */
export async function loadProjectReport(): Promise<ProjectReportRow[]> {
  const [projects, grouped] = await Promise.all([
    prisma.project.findMany({
      where: { isArchived: false },
      orderBy: { key: "asc" },
      select: { id: true, key: true, name: true },
    }),
    prisma.task.groupBy({
      by: ["projectId", "status"],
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
      completionRate: countable > 0 ? Math.round((byStatus.DONE / countable) * 100) : 0,
    };
  });
}
