"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/dal";
import { teamMemberSchema, teamSchema, updateTeamSchema } from "@/lib/validation/teams";

/**
 * Birim yonetimi (yalnizca sistem yoneticisi): birim olusturma/duzenleme/silme ve uyelik.
 * Birim projeden bagimsizdir; goreve birim atamak ise proje uyelerinin isidir (tasks.ts).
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

export async function addTeamMemberAction(
  _prev: TeamState,
  formData: FormData,
): Promise<TeamState> {
  await requireAdmin();
  const parsed = teamMemberSchema.safeParse({
    teamId: formData.get("teamId") ?? "",
    userId: formData.get("userId") ?? "",
  });
  if (!parsed.success) return fail(issue(parsed.error));
  const { teamId, userId } = parsed.data;

  const [team, user] = await Promise.all([
    prisma.team.findUnique({ where: { id: teamId }, select: { name: true } }),
    prisma.user.findUnique({ where: { id: userId }, select: { name: true, isActive: true } }),
  ]);
  if (!team) return fail("Birim bulunamadı.");
  if (!user?.isActive) return fail("Kullanıcı bulunamadı veya pasif.");

  await prisma.teamMember.upsert({
    where: { teamId_userId: { teamId, userId } },
    create: { teamId, userId },
    update: {},
  });
  revalidateTeams();
  return { ok: true, message: `${user.name}, ${team.name} birimine eklendi.`, stamp: Date.now() };
}

export async function removeTeamMemberAction(teamId: string, userId: string): Promise<void> {
  await requireAdmin();
  await prisma.teamMember.deleteMany({ where: { teamId, userId } });
  revalidateTeams();
}
