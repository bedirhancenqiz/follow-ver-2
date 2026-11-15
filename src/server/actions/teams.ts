"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/dal";
import { teamSchema, updateTeamSchema } from "@/lib/validation/teams";

/**
 * Birim yonetimi (yalnizca sistem yoneticisi): birim olusturma/duzenleme/silme.
 * Kimin hangi birimde oldugu "Kullanicilar" ekranindan yonetilir (actions/users.ts,
 * setUserTeamsAction). Birim projeden bagimsizdir; goreve birim atamak proje uyelerinin
 * isidir (tasks.ts).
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
