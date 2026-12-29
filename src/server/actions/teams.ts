"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/dal";
import { isSuperAdminRole } from "@/lib/roles";
import { teamMembersSchema, teamSchema, updateTeamSchema } from "@/lib/validation/teams";
import { existingUserIds, syncTeamMembers } from "@/server/teams";

/**
 * Birim yonetimi (yalnizca sistem yoneticisi): birim olusturma/duzenleme/silme ve
 * birime kullanici atama. Kullanici tarafindan atama "Kullanicilar" ekranindadir
 * (setUserTeamsAction). Birim projeden bagimsizdir; goreve birim atamak proje
 * uyelerinin isidir (tasks.ts).
 */

export type TeamState = { ok?: boolean; error?: string; message?: string; stamp?: number };

const TEAMS_PATH = "/admin/teams";

function fail(error: string): TeamState {
  return { error, stamp: Date.now() };
}

function issue(error: { issues: { message: string }[] }): string {
  return error.issues[0]?.message ?? "Geçersiz bilgiler.";
}

function isUniqueViolation(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: string }).code === "P2002";
}

function revalidateTeams() {
  revalidatePath(TEAMS_PATH);
  revalidatePath("/admin/users");
  // Birim adlari/renkleri gorev kartlarinda ve formlarda gorunur.
  revalidatePath("/", "layout");
}

export async function createTeamAction(_prev: TeamState, formData: FormData): Promise<TeamState> {
  await requireAdmin();
  const parsed = teamSchema.safeParse({
    name: formData.get("name") ?? "",
    color: formData.get("color") ?? "#575757",
    description: formData.get("description") ?? "",
  });
  if (!parsed.success) return fail(issue(parsed.error));

  try {
    await prisma.team.create({ data: parsed.data });
  } catch (err) {
    if (isUniqueViolation(err)) return fail(`"${parsed.data.name}" adlı bir birim zaten var.`);
    throw err;
  }
  revalidateTeams();
  return { ok: true, message: `"${parsed.data.name}" birimi oluşturuldu.`, stamp: Date.now() };
}

export async function updateTeamAction(_prev: TeamState, formData: FormData): Promise<TeamState> {
  await requireAdmin();
  const parsed = updateTeamSchema.safeParse({
    teamId: formData.get("teamId") ?? "",
    name: formData.get("name") ?? "",
    color: formData.get("color") ?? "#575757",
    description: formData.get("description") ?? "",
  });
  if (!parsed.success) return fail(issue(parsed.error));
  const { teamId, ...data } = parsed.data;

  try {
    const updated = await prisma.team.updateMany({ where: { id: teamId }, data });
    if (updated.count === 0) return fail("Birim bulunamadı.");
  } catch (err) {
    if (isUniqueViolation(err)) return fail(`"${data.name}" adlı bir birim zaten var.`);
    throw err;
  }
  revalidateTeams();
  return { ok: true, message: "Birim güncellendi.", stamp: Date.now() };
}

/** Birimi siler; atanmis gorevler birimsiz kalir (sema: onDelete SetNull), gorev silinmez. */
export async function deleteTeamAction(teamId: string): Promise<void> {
  await requireAdmin();
  await prisma.team.deleteMany({ where: { id: teamId } });
  revalidateTeams();
}

/**
 * Birimin uyelerini verilen listeyle esitler. Kullanicinin diger birimleri durur.
 * ADMIN, SUPER_ADMIN hesabinin uyeligini degistiremez; mevcut kayit korunur.
 */
export async function setTeamMembersAction(
  _prev: TeamState,
  formData: FormData,
): Promise<TeamState> {
  const admin = await requireAdmin();
  const parsed = teamMembersSchema.safeParse({
    teamId: formData.get("teamId") ?? "",
    userIds: formData.getAll("userIds").map(String),
  });
  if (!parsed.success) return fail(issue(parsed.error));

  const team = await prisma.team.findUnique({
    where: { id: parsed.data.teamId },
    select: { id: true, name: true },
  });
  if (!team) return fail("Birim bulunamadı.");

  const requested = await existingUserIds(parsed.data.userIds);
  const actorIsSuper = isSuperAdminRole(admin.role);
  const [requestedUsers, currentMembers] = await Promise.all([
    requested.length === 0
      ? Promise.resolve([])
      : prisma.user.findMany({
          where: { id: { in: requested } },
          select: { id: true, role: true },
        }),
    prisma.teamMember.findMany({
      where: { teamId: team.id },
      select: { userId: true, user: { select: { role: true, deletedAt: true } } },
    }),
  ]);

  const nextIds = requestedUsers
    .filter((user) => actorIsSuper || user.role !== "SUPER_ADMIN")
    .map((user) => user.id);
  if (!actorIsSuper) {
    for (const member of currentMembers) {
      if (member.user.role === "SUPER_ADMIN" && !member.user.deletedAt) {
        nextIds.push(member.userId);
      }
    }
  }

  await prisma.$transaction((tx) => syncTeamMembers(team.id, nextIds, tx));
  revalidateTeams();
  return { ok: true, message: `"${team.name}" üyeleri güncellendi.`, stamp: Date.now() };
}
