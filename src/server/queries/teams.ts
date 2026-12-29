import type { Role } from "@/generated/prisma/client";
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

export type TeamAssignableUser = {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  role: Role;
};

/** Birimler ekranindaki uye secici: silinmemis hesaplar. */
export async function loadUsersForTeamAdmin(): Promise<TeamAssignableUser[]> {
  return prisma.user.findMany({
    where: { deletedAt: null },
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
    select: { id: true, name: true, email: true, isActive: true, role: true },
  });
}

/** Yonetici "Birimler" ekrani: birimler, uyeleri ve acik gorev sayilari. */
export async function loadTeamsForAdmin() {
  const [teams, openCounts] = await Promise.all([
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
  ]);
  const open = new Map(openCounts.map((row) => [row.teamId, row._count._all]));
  return teams.map((team) => ({ ...team, openTasks: open.get(team.id) ?? 0 }));
}
