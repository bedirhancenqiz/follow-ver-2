import { prisma } from "@/lib/prisma";

export type TeamOption = { id: string; name: string; color: string };

/**
 * Gorev formu ve filtreler icin birim listesi. Birim adlari herkese aciktir (sistem geneli
 * organizasyon bilgisi); uyeleri yalnizca yonetici ekraninda gosterilir.
 */
export async function loadTeamOptions(): Promise<TeamOption[]> {
  return prisma.team.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, color: true },
  });
}

/** Kullanicinin uyesi oldugu birimler ("Birimlerim" filtresi). */
export async function loadMyTeamIds(userId: string): Promise<string[]> {
  const rows = await prisma.teamMember.findMany({ where: { userId }, select: { teamId: true } });
  return rows.map((row) => row.teamId);
}

/** Yonetici "Birimler" ekrani: birimler, uyeleri ve acik gorev sayilari. */
export async function loadTeamsForAdmin() {
  const [teams, openCounts, users] = await Promise.all([
    prisma.team.findMany({
      orderBy: { name: "asc" },
      include: {
        members: {
          orderBy: { user: { name: "asc" } },
          select: { user: { select: { id: true, name: true, email: true, isActive: true } } },
        },
      },
    }),
    prisma.task.groupBy({
      by: ["teamId"],
      where: { teamId: { not: null }, status: { in: ["TODO", "IN_PROGRESS", "IN_REVIEW"] } },
      _count: { _all: true },
    }),
    prisma.user.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);
  const open = new Map(openCounts.map((row) => [row.teamId, row._count._all]));
  return {
    teams: teams.map((team) => ({ ...team, openTasks: open.get(team.id) ?? 0 })),
    users,
  };
}
