"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { AccessError, assertProjectOwner, requireAdmin } from "@/lib/dal";
import { fieldChange, logActivity, type ActivityEntry } from "@/server/activity";
import { removeAttachmentFiles, storedNamesOfProject } from "@/server/attachments";
import { evictFromProject } from "@/server/realtime";
import {
  createProjectSchema,
  projectMemberSchema,
  projectRoleSchema,
  tagSchema,
  updateProjectSchema,
} from "@/lib/validation/projects";

export type ProjectState = { ok?: boolean; error?: string; message?: string };

function issue(error: { issues: { message: string }[] }): string {
  return error.issues[0]?.message ?? "Geçersiz bilgiler.";
}

/** AccessError kullaniciya mesaj olarak doner; digerleri yukari firlar. */
function accessMessage(err: unknown): string {
  if (err instanceof AccessError) return err.message;
  throw err;
}

function revalidateProject(projectId: string) {
  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}`);
}

// ---------- Proje ----------

export async function createProjectAction(
  _prev: ProjectState,
  formData: FormData,
): Promise<ProjectState> {
  // Proje yalnizca yonetici tarafindan acilir; acan kisi otomatik olarak proje sahibi olur.
  const admin = await requireAdmin();
  const parsed = createProjectSchema.safeParse({
    key: formData.get("key") ?? "",
    name: formData.get("name") ?? "",
    description: formData.get("description") ?? "",
  });
  if (!parsed.success) return { error: issue(parsed.error) };
  const { key, name, description } = parsed.data;

  if (await prisma.project.findUnique({ where: { key } })) {
    return { error: `"${key}" kodu başka bir projede kullanılıyor.` };
  }

  const project = await prisma.project.create({
    data: {
      key,
      name,
      description,
      createdById: admin.id,
      members: { create: { userId: admin.id, role: "OWNER" } },
    },
  });

  await logActivity({
    actorId: admin.id,
    action: "PROJECT_CREATED",
    projectId: project.id,
    meta: { subject: `${key} — ${name}` },
  });

  revalidatePath("/projects");
  redirect(`/projects/${project.id}`);
}

export async function updateProjectAction(
  _prev: ProjectState,
  formData: FormData,
): Promise<ProjectState> {
  const parsed = updateProjectSchema.safeParse({
    projectId: formData.get("projectId") ?? "",
    name: formData.get("name") ?? "",
    description: formData.get("description") ?? "",
  });
  if (!parsed.success) return { error: issue(parsed.error) };
  const { projectId, name, description } = parsed.data;

  let actorId: string;
  try {
    const access = await assertProjectOwner(projectId);
    actorId = access.user.id;
  } catch (err) {
    return { error: accessMessage(err) };
  }

  const before = await prisma.project.findUnique({
    where: { id: projectId },
    select: { name: true, description: true },
  });
  await prisma.project.update({ where: { id: projectId }, data: { name, description } });

  const entries: ActivityEntry[] = [];
  const nameChange = fieldChange("name", before?.name, name);
  if (nameChange) entries.push({ actorId, action: "PROJECT_UPDATED", projectId, meta: nameChange });
  if ((before?.description ?? "") !== (description ?? "")) {
    entries.push({
      actorId,
      action: "PROJECT_UPDATED",
      projectId,
      meta: { field: "description" },
    });
  }
  await logActivity(entries);

  revalidateProject(projectId);
  return { ok: true, message: "Proje güncellendi." };
}

export async function setProjectArchivedAction(
  projectId: string,
  isArchived: boolean,
): Promise<void> {
  const { user } = await assertProjectOwner(projectId);
  await prisma.project.update({ where: { id: projectId }, data: { isArchived } });
  await logActivity({
    actorId: user.id,
    action: "PROJECT_ARCHIVED",
    projectId,
    meta: { subject: isArchived ? "Arşivlendi" : "Arşivden çıkarıldı" },
  });
  revalidateProject(projectId);
}

export async function deleteProjectAction(projectId: string): Promise<void> {
  await assertProjectOwner(projectId);
  // Gorevler, etiketler ve uyelikler sema tarafinda cascade ile silinir; diskteki ek
  // dosyalar silinmez, bu yuzden adlari once toplanir.
  const storedNames = await storedNamesOfProject(projectId);
  await prisma.project.delete({ where: { id: projectId } });
  await removeAttachmentFiles(storedNames);
  revalidatePath("/projects");
  redirect("/projects");
}

// ---------- Uyeler ----------

async function assertNotLastOwner(projectId: string, userId: string): Promise<void> {
  const otherOwners = await prisma.projectMember.count({
    where: { projectId, role: "OWNER", NOT: { userId } },
  });
  if (otherOwners === 0) throw new AccessError("Projede en az bir sahip kalmalı.");
}

export async function addProjectMemberAction(
  _prev: ProjectState,
  formData: FormData,
): Promise<ProjectState> {
  const parsed = projectMemberSchema.safeParse({
    projectId: formData.get("projectId") ?? "",
    userId: formData.get("userId") ?? "",
    role: formData.get("role") ?? "MEMBER",
  });
  if (!parsed.success) return { error: issue(parsed.error) };
  const { projectId, userId, role } = parsed.data;

  let actorId: string;
  try {
    const access = await assertProjectOwner(projectId);
    actorId = access.user.id;
  } catch (err) {
    return { error: accessMessage(err) };
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.isActive) return { error: "Kullanıcı bulunamadı veya pasif." };

  const existing = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId } },
  });
  if (existing) return { error: `${user.name} zaten bu projenin üyesi.` };

  await prisma.projectMember.create({ data: { projectId, userId, role } });
  await logActivity({
    actorId,
    action: "MEMBER_ADDED",
    projectId,
    meta: { subject: user.name },
  });
  revalidateProject(projectId);
  return { ok: true, message: `${user.name} projeye eklendi.` };
}

export async function removeProjectMemberAction(projectId: string, userId: string): Promise<void> {
  const { user: actor } = await assertProjectOwner(projectId);
  await assertNotLastOwner(projectId, userId);
  const removed = await prisma.user.findUnique({
    where: { id: userId },
    select: { name: true },
  });
  await prisma.projectMember.delete({ where: { projectId_userId: { projectId, userId } } });
  await logActivity({
    actorId: actor.id,
    action: "MEMBER_REMOVED",
    projectId,
    meta: { subject: removed?.name ?? null },
  });
  // Gorev atamalari sema tarafinda SetNull; cikarilan uyenin gorevleri atanmamis kalir.
  await prisma.task.updateMany({
    where: { projectId, assigneeId: userId },
    data: { assigneeId: null },
  });
  // Acik soketi proje odasindan cikar; yoksa yeniden baglanana kadar olaylari almaya devam eder.
  await evictFromProject(projectId, userId);
  revalidateProject(projectId);
}

export async function setProjectMemberRoleAction(
  projectId: string,
  userId: string,
  roleRaw: string,
): Promise<void> {
  await assertProjectOwner(projectId);
  const role = projectRoleSchema.parse(roleRaw);
  if (role === "MEMBER") await assertNotLastOwner(projectId, userId);
  await prisma.projectMember.update({
    where: { projectId_userId: { projectId, userId } },
    data: { role },
  });
  revalidateProject(projectId);
}

// ---------- Etiketler ----------

export async function createTagAction(
  _prev: ProjectState,
  formData: FormData,
): Promise<ProjectState> {
  const parsed = tagSchema.safeParse({
    projectId: formData.get("projectId") ?? "",
    name: formData.get("name") ?? "",
    color: formData.get("color") ?? "#71717a",
  });
  if (!parsed.success) return { error: issue(parsed.error) };
  const { projectId, name, color } = parsed.data;

  let actorId: string;
  try {
    const access = await assertProjectOwner(projectId);
    actorId = access.user.id;
  } catch (err) {
    return { error: accessMessage(err) };
  }

  const existing = await prisma.tag.findUnique({ where: { projectId_name: { projectId, name } } });
  if (existing) return { error: `"${name}" etiketi zaten var.` };

  await prisma.tag.create({ data: { projectId, name, color } });
  await logActivity({ actorId, action: "TAG_ADDED", projectId, meta: { subject: name } });
  revalidateProject(projectId);
  return { ok: true, message: `"${name}" etiketi eklendi.` };
}

export async function deleteTagAction(projectId: string, tagId: string): Promise<void> {
  const { user } = await assertProjectOwner(projectId);
  // Etiket yalnizca bu projeye aitse silinir.
  const tag = await prisma.tag.findFirst({
    where: { id: tagId, projectId },
    select: { name: true },
  });
  await prisma.tag.deleteMany({ where: { id: tagId, projectId } });
  if (tag) {
    await logActivity({
      actorId: user.id,
      action: "TAG_REMOVED",
      projectId,
      meta: { subject: tag.name },
    });
  }
  revalidateProject(projectId);
}
