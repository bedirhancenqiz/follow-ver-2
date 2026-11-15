import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

type Client = Prisma.TransactionClient | typeof prisma;

/**
 * Formdan veya davetten gelen birim id'lerini var olan birimlere indirger (tekrarlar ve
 * silinmis birimler atilir). Birim uyeligi yazan her yer bundan gecer.
 */
export async function existingTeamIds(ids: string[], client: Client = prisma): Promise<string[]> {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return [];
  const rows = await client.team.findMany({ where: { id: { in: unique } }, select: { id: true } });
  return rows.map((row) => row.id);
}

/** Kullanicinin birim uyeliklerini verilen listeyle esitler (eksikler eklenir, fazlalar silinir). */
export async function syncUserTeams(
  userId: string,
  teamIds: string[],
  client: Client = prisma,
): Promise<void> {
  const valid = await existingTeamIds(teamIds, client);
  await client.teamMember.deleteMany({ where: { userId, teamId: { notIn: valid } } });
  if (valid.length > 0) {
    await client.teamMember.createMany({
      data: valid.map((teamId) => ({ teamId, userId })),
      skipDuplicates: true,
    });
  }
}
