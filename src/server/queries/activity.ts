import type { ActivityAction } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import type { ActivityMeta } from "@/lib/activity";

export type ActivityRow = {
  id: string;
  action: ActivityAction;
  meta: ActivityMeta | null;
  createdAt: Date;
  actor: { id: string; name: string; avatarPath: string | null };
  task: { id: string; number: number; title: string } | null;
};

const ROW_SELECT = {
  id: true,
  action: true,
  meta: true,
  createdAt: true,
  actor: { select: { id: true, name: true, avatarPath: true } },
  task: { select: { id: true, number: true, title: true } },
} as const;

/** Prisma Json alani `unknown` gelir; okurken bilinen sekle daraltilir. */
function toRow(row: {
  id: string;
  action: ActivityAction;
  meta: unknown;
  createdAt: Date;
  actor: { id: string; name: string; avatarPath: string | null };
  task: { id: string; number: number; title: string } | null;
}): ActivityRow {
  return {
    ...row,
    meta: row.meta && typeof row.meta === "object" ? (row.meta as ActivityMeta) : null,
  };
}

/** Gorev detayindaki zaman cizelgesi (eskiden yeniye). */
export async function loadTaskActivity(taskId: string): Promise<ActivityRow[]> {
  const rows = await prisma.activityLog.findMany({
    where: { taskId },
    orderBy: { createdAt: "asc" },
    select: ROW_SELECT,
  });
  return rows.map(toRow);
}

export const PROJECT_ACTIVITY_LIMIT = 100;

export type ActivityFilter = { actorId?: string; action?: ActivityAction };

/** Proje aktivite sayfasi: en yeni 100 olay, istege bagli kisi/tip filtresi. */
export async function loadProjectActivity(
  projectId: string,
  filter: ActivityFilter = {},
): Promise<ActivityRow[]> {
  const rows = await prisma.activityLog.findMany({
    where: {
      projectId,
      ...(filter.actorId ? { actorId: filter.actorId } : {}),
      ...(filter.action ? { action: filter.action } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: PROJECT_ACTIVITY_LIMIT,
    select: ROW_SELECT,
  });
  return rows.map(toRow);
}

const ADMIN_ACTIONS: ActivityAction[] = [
  "USER_CREATED",
  "USER_ROLE_CHANGED",
  "USER_ACTIVATED",
  "USER_DEACTIVATED",
  "USER_DELETED",
  "USER_PASSWORD_RESET",
  "USER_TOTP_RESET",
  "INVITATION_SENT",
  "MAIL_SETTINGS_UPDATED",
];

/** Yonetici kullanici/SMTP islemleri (proje bagimsiz). */
export async function loadAdminActivity(limit: number): Promise<ActivityRow[]> {
  const rows = await prisma.activityLog.findMany({
    where: { action: { in: ADMIN_ACTIONS } },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: ROW_SELECT,
  });
  return rows.map(toRow);
}

/** Dashboard'daki "son aktiviteler": yalnizca kullanicinin uyesi oldugu projeler. */
export async function loadRecentActivityForUser(
  userId: string,
  limit: number,
): Promise<(ActivityRow & { project: { id: string; key: string } | null })[]> {
  const rows = await prisma.activityLog.findMany({
    where: { project: { members: { some: { userId } } } },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: { ...ROW_SELECT, project: { select: { id: true, key: true } } },
  });
  return rows.map((row) => ({ ...toRow(row), project: row.project }));
}
