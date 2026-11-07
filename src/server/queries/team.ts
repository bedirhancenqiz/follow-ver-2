import { prisma } from "@/lib/prisma";

export type TeamRow = {
  id: string;
  name: string;
  email: string;
  avatarPath: string | null;
  roleLabel: string;
  todo: number;
  inProgress: number;
  inReview: number;
  done: number;
};

/** Ekip ekrani (SPEC.md §5.5): uyelik projelerindeki aktif kullanicilarin is yuku. */
export async function loadTeamWorkload(projectIds: string[]): Promise<TeamRow[]> {
  if (projectIds.length === 0) return [];

  const members = await prisma.projectMember.findMany({
    where: { projectId: { in: projectIds }, user: { isActive: true } },
    select: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          avatarPath: true,
          role: true,
          createdAt: true,
        },
      },
    },
    distinct: ["userId"],
  });
  const users = [...new Map(members.map((m) => [m.user.id, m.user])).values()].sort(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
  );
  if (users.length === 0) return [];

  const tasks = await prisma.task.groupBy({
    by: ["assigneeId", "status"],
    where: {
      projectId: { in: projectIds },
      assigneeId: { in: users.map((u) => u.id) },
      status: { in: ["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE"] },
    },
    _count: { _all: true },
  });

  const byUser = new Map<string, Record<string, number>>();
  for (const row of tasks) {
    if (!row.assigneeId) continue;
    const counts = byUser.get(row.assigneeId) ?? {};
    counts[row.status] = row._count._all;
    byUser.set(row.assigneeId, counts);
  }

  return users.map((user) => {
    const counts = byUser.get(user.id) ?? {};
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      avatarPath: user.avatarPath,
      roleLabel: user.role === "ADMIN" ? "Yönetici" : "Üye",
      todo: counts.TODO ?? 0,
      inProgress: counts.IN_PROGRESS ?? 0,
      inReview: counts.IN_REVIEW ?? 0,
      done: counts.DONE ?? 0,
    };
  });
}
