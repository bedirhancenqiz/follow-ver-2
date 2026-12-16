"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { TaskPriority, TaskStatus } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { AccessError, assertProjectWritable } from "@/lib/dal";
import { STATUS_LABELS } from "@/lib/labels";
import { parseDueDate } from "@/lib/format";
import { extractMentionIds } from "@/lib/mentions";
import { removeAttachmentFiles, storedNamesOfTask } from "@/server/attachments";
import { emitToProject } from "@/server/realtime";
import { createTaskWithNextNumber, firstMentionedMember } from "@/server/tasks";
import {
  notifyAssignee,
  notifyOwnersNewTask,
  notifyMentions,
  notifyTaskStatusChanged,
  notifyTeam,
} from "@/server/notifications";
import { fieldChange, logActivity, type ActivityEntry } from "@/server/activity";
import {
  createTaskSchema,
  moveTaskSchema,
  taskStatusChangeSchema,
  updateTaskSchema,
} from "@/lib/validation/tasks";

/** Hata halinde forma geri verilen ham degerler (React 19 formu aksiyondan sonra sifirlar). */
export type TaskFormEcho = {
  title: string;
  description: string;
  assigneeId: string;
  teamId: string;
  status: string;
  priority: string;
  startDate: string;
  dueDate: string;
  tagIds: string[];
};

export type TaskState = {
  ok?: boolean;
  error?: string;
  message?: string;
  /** Her yanitta degisir; istemci alanlari bu anahtarla yeniden kurar. */
  stamp?: number;
  values?: TaskFormEcho;
};

function issue(error: { issues: { message: string }[] }): string {
  return error.issues[0]?.message ?? "Geçersiz bilgiler.";
}

function accessMessage(err: unknown): string {
  if (err instanceof AccessError) return err.message;
  throw err;
}

function echoOf(raw: TaskFormEcho & { projectId: string }): TaskFormEcho {
  return {
    title: raw.title,
    description: raw.description,
    assigneeId: raw.assigneeId,
    teamId: raw.teamId,
    status: raw.status,
    priority: raw.priority,
    startDate: raw.startDate,
    dueDate: raw.dueDate,
    tagIds: raw.tagIds,
  };
}

function taskFail(error: string, raw: TaskFormEcho & { projectId: string }): TaskState {
  return { error, stamp: Date.now(), values: echoOf(raw) };
}

function taskFields(formData: FormData) {
  return {
    projectId: String(formData.get("projectId") ?? ""),
    title: String(formData.get("title") ?? ""),
    description: String(formData.get("description") ?? ""),
    assigneeId: String(formData.get("assigneeId") ?? ""),
    teamId: String(formData.get("teamId") ?? ""),
    status: String(formData.get("status") ?? "TODO"),
    priority: String(formData.get("priority") ?? "MEDIUM"),
    startDate: String(formData.get("startDate") ?? ""),
    dueDate: String(formData.get("dueDate") ?? ""),
    tagIds: formData.getAll("tagIds").map(String),
  };
}

/** Atanan kisi projenin aktif uyesi olmali. Aktivite kaydi icin adini dondurur. */
async function assertAssignee(
  projectId: string,
  assigneeId: string | null,
): Promise<string | null> {
  if (!assigneeId) return null;
  const member = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId: assigneeId } },
    include: { user: { select: { isActive: true, name: true } } },
  });
  if (!member || !member.user.isActive) {
    throw new AccessError("Atanan kişi bu projenin aktif üyesi değil.");
  }
  return member.user.name;
}

/** Birim var mi? Aktivite kaydi ve bildirim icin adini dondurur. */
async function assertTeam(teamId: string | null): Promise<string | null> {
  if (!teamId) return null;
  const team = await prisma.team.findUnique({ where: { id: teamId }, select: { name: true } });
  if (!team) throw new AccessError("Seçilen birim bulunamadı.");
  return team.name;
}

/** Yalnizca projeye ait etiketler kabul edilir. */
async function projectTagIds(projectId: string, tagIds: string[]): Promise<string[]> {
  if (tagIds.length === 0) return [];
  const tags = await prisma.tag.findMany({
    where: { projectId, id: { in: tagIds } },
    select: { id: true },
  });
  return tags.map((tag) => tag.id);
}

/** Tarih alanlari kayitta gun hassasiyetinde tutulur (saat bilgisi gurultu yaratir). */
function dayValue(date: Date | null): string | null {
  return date ? date.toISOString().slice(0, 10) : null;
}

/**
 * Gorev guncellemesini alan alan aktivite kaydina cevirir: her degisen alan ayri satir olur,
 * boylece gorev zaman cizelgesinde "durum: X → Y" gibi okunur.
 */
function taskUpdateEntries(opts: {
  actorId: string;
  projectId: string;
  taskId: string;
  before: {
    title: string;
    description: string | null;
    status: TaskStatus;
    priority: TaskPriority;
    dueDate: Date | null;
    assigneeId: string | null;
    assignee: { name: string } | null;
    teamId: string | null;
    team: { name: string } | null;
  };
  after: {
    title: string;
    description: string | null;
    status: TaskStatus;
    priority: TaskPriority;
    dueDate: Date | null;
    assigneeId: string | null;
    teamId: string | null;
  };
  newAssigneeName: string | null;
  newTeamName: string | null;
}): ActivityEntry[] {
  const { actorId, projectId, taskId, before, after } = opts;
  const base = { actorId, projectId, taskId };
  const entries: ActivityEntry[] = [];

  const status = fieldChange("status", before.status, after.status);
  if (status) entries.push({ ...base, action: "TASK_STATUS_CHANGED", meta: status });

  const priority = fieldChange("priority", before.priority, after.priority);
  if (priority) entries.push({ ...base, action: "TASK_PRIORITY_CHANGED", meta: priority });

  const due = fieldChange("dueDate", dayValue(before.dueDate), dayValue(after.dueDate));
  if (due) entries.push({ ...base, action: "TASK_DUE_DATE_CHANGED", meta: due });

  if (before.assigneeId !== after.assigneeId) {
    entries.push({
      ...base,
      action: after.assigneeId ? "TASK_ASSIGNED" : "TASK_UNASSIGNED",
      meta: {
        field: "assignee",
        from: before.assignee?.name ?? null,
        to: opts.newAssigneeName,
      },
    });
  }

  if (before.teamId !== after.teamId) {
    entries.push({
      ...base,
      action: "TASK_UPDATED",
      meta: { field: "team", from: before.team?.name ?? null, to: opts.newTeamName },
    });
  }

  const title = fieldChange("title", before.title, after.title);
  if (title) entries.push({ ...base, action: "TASK_UPDATED", meta: title });

  // Aciklama uzun olabilir; eski/yeni metin yerine yalnizca "açıklama değişti" kaydi tutulur.
  if ((before.description ?? "") !== (after.description ?? "")) {
    entries.push({ ...base, action: "TASK_UPDATED", meta: { field: "description" } });
  }

  return entries;
}

// ---------- Olusturma ----------

export async function createTaskAction(_prev: TaskState, formData: FormData): Promise<TaskState> {
  const raw = taskFields(formData);
  const parsed = createTaskSchema.safeParse(raw);
  if (!parsed.success) return taskFail(issue(parsed.error), raw);
  const {
    projectId,
    title,
    description,
    assigneeId,
    teamId,
    status,
    priority,
    startDate,
    dueDate,
    tagIds,
  } = parsed.data;

  try {
    const { user, project } = await assertProjectWritable(projectId);
    // Atanan ve birim secilmediyse aciklamada ilk etiketlenen uye atanir ("@Ali raporu hazırla").
    // Birime atanan gorevde etiketleme atama sayilmaz: is bilerek kisiye degil birime verilmistir.
    const mentionAssigneeId =
      assigneeId || teamId ? null : await firstMentionedMember(projectId, description);
    const finalAssigneeId = assigneeId ?? mentionAssigneeId;
    const assigneeName = await assertAssignee(projectId, finalAssigneeId);
    const teamName = await assertTeam(teamId);
    const tags = await projectTagIds(projectId, tagIds);

    const task = await createTaskWithNextNumber({
      projectId,
      title,
      description,
      assigneeId: finalAssigneeId,
      teamId,
      status,
      priority,
      startDate: startDate ? parseDueDate(startDate) : null,
      dueDate: dueDate ? parseDueDate(dueDate) : null,
      createdById: user.id,
      completedAt: status === "DONE" ? new Date() : null,
      tags,
    });
    const taskRef = `${project.key}-${task.number}`;

    if (finalAssigneeId) {
      await notifyAssignee({
        assigneeId: finalAssigneeId,
        actorId: user.id,
        actorName: user.name,
        projectId,
        projectName: project.name,
        taskId: task.id,
        taskRef,
        title,
        dueDate: task.dueDate,
        priority,
      });
    }

    const teamNotified =
      teamId && teamName
        ? await notifyTeam({
            teamId,
            teamName,
            actorId: user.id,
            actorName: user.name,
            projectId,
            projectName: project.name,
            taskId: task.id,
            taskRef,
            title,
            exclude: finalAssigneeId ? [finalAssigneeId] : [],
          })
        : [];

    // Atanan kisi ve birim uyeleri zaten atama bildirimi aldi; ayrica mention bildirimi yazilmaz.
    await notifyMentions({
      text: description ?? "",
      actor: user,
      projectId,
      title: `${user.name} sizi ${taskRef} görevinde etiketledi`,
      link: `/projects/${projectId}/tasks/${task.id}`,
      taskId: task.id,
      alreadyMentioned: [...(finalAssigneeId ? [finalAssigneeId] : []), ...teamNotified],
    });

    await notifyOwnersNewTask({
      actorId: user.id,
      actorName: user.name,
      projectId,
      projectName: project.name,
      taskId: task.id,
      taskRef,
      title,
    });

    await logActivity({
      actorId: user.id,
      action: "TASK_CREATED",
      projectId,
      taskId: task.id,
      meta: { subject: `${taskRef} — ${title}` },
    });

    revalidatePath(`/projects/${projectId}`);
    emitToProject(projectId, "task:created", { taskId: task.id, actorId: user.id });
    // Basarida deger dondurulmez: form bos halde yeniden kurulur.
    const message = mentionAssigneeId
      ? `${taskRef} oluşturuldu. Etiketlenen kişiye atandı: ${assigneeName}.`
      : teamName
        ? `${taskRef} oluşturuldu ve ${teamName} birimine atandı.`
        : `${taskRef} oluşturuldu.`;
    return { ok: true, message, stamp: Date.now() };
  } catch (err) {
    return taskFail(accessMessage(err), raw);
  }
}

// ---------- Guncelleme ----------

export async function updateTaskAction(_prev: TaskState, formData: FormData): Promise<TaskState> {
  const raw = taskFields(formData);
  const parsed = updateTaskSchema.safeParse({
    ...raw,
    taskId: String(formData.get("taskId") ?? ""),
  });
  if (!parsed.success) return taskFail(issue(parsed.error), raw);
  const {
    taskId,
    projectId,
    title,
    description,
    assigneeId,
    teamId,
    status,
    priority,
    startDate,
    dueDate,
    tagIds,
  } = parsed.data;

  try {
    const { user, project } = await assertProjectWritable(projectId);

    const current = await prisma.task.findUnique({
      where: { id: taskId },
      select: {
        id: true,
        projectId: true,
        number: true,
        assigneeId: true,
        completedAt: true,
        status: true,
        title: true,
        description: true,
        priority: true,
        startDate: true,
        dueDate: true,
        assignee: { select: { name: true } },
        teamId: true,
        team: { select: { name: true } },
      },
    });
    if (!current || current.projectId !== projectId) {
      return taskFail("Görev bulunamadı.", raw);
    }

    const newAssigneeName = await assertAssignee(projectId, assigneeId);
    const newTeamName = await assertTeam(teamId);
    const tags = await projectTagIds(projectId, tagIds);
    const due = dueDate ? parseDueDate(dueDate) : null;
    const startRaw = startDate ? parseDueDate(startDate) : null;
    // Baslangic terminden sonraysa terminle esitlenir (SPEC.md §5.7).
    const start = startRaw && due && startRaw > due ? due : startRaw;

    await prisma.$transaction([
      prisma.taskTag.deleteMany({ where: { taskId } }),
      prisma.task.update({
        where: { id: taskId },
        data: {
          title,
          description,
          assigneeId,
          teamId,
          status,
          priority,
          startDate: start,
          dueDate: due,
          completedAt: status === "DONE" ? (current.completedAt ?? new Date()) : null,
          tags: { create: tags.map((tagId) => ({ tagId })) },
        },
      }),
    ]);

    if (assigneeId && assigneeId !== current.assigneeId) {
      await notifyAssignee({
        assigneeId,
        actorId: user.id,
        actorName: user.name,
        projectId,
        projectName: project.name,
        taskId,
        taskRef: `${project.key}-${current.number}`,
        title,
        dueDate: due,
        priority,
      });
    } else if (status !== current.status) {
      // Atama degismediyse, gorevin ustundeki kisiye durum degisikligini haber ver.
      await notifyTaskStatusChanged({
        assigneeId,
        actor: { id: user.id, name: user.name },
        projectId,
        taskId,
        taskRef: `${project.key}-${current.number}`,
        title,
        statusLabel: STATUS_LABELS[status],
      });
    }

    // Birim degistiyse yeni birimin (projeye uye) kisileri haber alir.
    const teamNotified =
      teamId && newTeamName && teamId !== current.teamId
        ? await notifyTeam({
            teamId,
            teamName: newTeamName,
            actorId: user.id,
            actorName: user.name,
            projectId,
            projectName: project.name,
            taskId,
            taskRef: `${project.key}-${current.number}`,
            title,
            exclude: assigneeId ? [assigneeId] : [],
          })
        : [];

    // Duzenlemede yalnizca aciklamaya YENI eklenen kisiler bildirim alir.
    const assignmentChanged = assigneeId !== null && assigneeId !== current.assigneeId;
    await notifyMentions({
      text: description ?? "",
      actor: user,
      projectId,
      title: `${user.name} sizi ${project.key}-${current.number} görevinde etiketledi`,
      link: `/projects/${projectId}/tasks/${taskId}`,
      taskId,
      alreadyMentioned: [
        ...extractMentionIds(current.description ?? ""),
        ...(assignmentChanged ? [assigneeId] : []),
        ...teamNotified,
      ],
    });

    await logActivity(
      taskUpdateEntries({
        actorId: user.id,
        projectId,
        taskId,
        before: current,
        after: { title, description, status, priority, dueDate: due, assigneeId, teamId },
        newAssigneeName,
        newTeamName,
      }),
    );

    revalidatePath(`/projects/${projectId}`);
    emitToProject(projectId, "task:updated", { taskId, actorId: user.id });
    return { ok: true, message: "Görev güncellendi.", stamp: Date.now(), values: echoOf(raw) };
  } catch (err) {
    return taskFail(accessMessage(err), raw);
  }
}

/** Listeden hizli durum degisikligi. */
export async function setTaskStatusAction(taskId: string, statusRaw: string): Promise<void> {
  const parsed = taskStatusChangeSchema.parse({ taskId, status: statusRaw });
  const task = await prisma.task.findUnique({
    where: { id: parsed.taskId },
    select: {
      projectId: true,
      completedAt: true,
      status: true,
      number: true,
      title: true,
      assigneeId: true,
      project: { select: { key: true } },
    },
  });
  if (!task) throw new AccessError("Görev bulunamadı.");

  const { user } = await assertProjectWritable(task.projectId);
  await prisma.task.update({
    where: { id: parsed.taskId },
    data: {
      status: parsed.status,
      completedAt: parsed.status === "DONE" ? (task.completedAt ?? new Date()) : null,
    },
  });

  if (task.status !== parsed.status) {
    await notifyTaskStatusChanged({
      assigneeId: task.assigneeId,
      actor: { id: user.id, name: user.name },
      projectId: task.projectId,
      taskId: parsed.taskId,
      taskRef: `${task.project.key}-${task.number}`,
      title: task.title,
      statusLabel: STATUS_LABELS[parsed.status],
    });
    await logActivity({
      actorId: user.id,
      action: "TASK_STATUS_CHANGED",
      projectId: task.projectId,
      taskId: parsed.taskId,
      meta: { field: "status", from: task.status, to: parsed.status },
    });
  }

  revalidatePath(`/projects/${task.projectId}`);
  emitToProject(task.projectId, "task:updated", { taskId: parsed.taskId, actorId: user.id });
}

export async function deleteTaskAction(taskId: string): Promise<void> {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    select: {
      projectId: true,
      createdById: true,
      number: true,
      title: true,
      project: { select: { key: true } },
    },
  });
  if (!task) throw new AccessError("Görev bulunamadı.");

  // Arsivli projede silme de bir yazma islemidir (docs/YETKI-MATRISI.md bolum 3).
  const { user, isOwner } = await assertProjectWritable(task.projectId);
  // Gorevi yalnizca olusturan kisi veya proje sahibi silebilir.
  if (!isOwner && task.createdById !== user.id) {
    throw new AccessError("Görevi yalnızca oluşturan kişi veya proje sahibi silebilir.");
  }

  const storedNames = await storedNamesOfTask(taskId);
  await prisma.task.delete({ where: { id: taskId } });
  await removeAttachmentFiles(storedNames);

  // taskId verilmez: gorev silindigi icin kayit da cascade ile silinirdi, referans meta'da kalir.
  await logActivity({
    actorId: user.id,
    action: "TASK_DELETED",
    projectId: task.projectId,
    meta: { subject: `${task.project.key}-${task.number} — ${task.title}` },
  });

  revalidatePath(`/projects/${task.projectId}`);
  emitToProject(task.projectId, "task:deleted", { taskId, actorId: user.id });
  redirect(`/projects/${task.projectId}`);
}

// ---------- Kanban ----------

export type MoveResult = { ok: true } | { ok: false; error: string };

/**
 * Kanbanda surukle-birak sonucu: gorevin durumu ve hedef sutunun tamaminin sirasi yazilir.
 * Istemci iyimser gunceller; burada hata donerse kartlar eski yerine alinir.
 */
export async function moveTaskAction(input: {
  taskId: string;
  status: TaskStatus;
  orderedIds: string[];
}): Promise<MoveResult> {
  const parsed = moveTaskSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: issue(parsed.error) };
  const { taskId, status, orderedIds } = parsed.data;

  try {
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      select: {
        projectId: true,
        completedAt: true,
        status: true,
        number: true,
        title: true,
        assigneeId: true,
        project: { select: { key: true } },
      },
    });
    if (!task) return { ok: false, error: "Görev bulunamadı." };

    const { user } = await assertProjectWritable(task.projectId);

    // Siradaki her id ayni projeye ait olmali (baska projenin gorevi tasinamaz).
    const owned = await prisma.task.count({
      where: { projectId: task.projectId, id: { in: orderedIds } },
    });
    if (owned !== orderedIds.length) return { ok: false, error: "Geçersiz sıralama." };

    await prisma.$transaction([
      prisma.task.update({
        where: { id: taskId },
        data: {
          status,
          completedAt: status === "DONE" ? (task.completedAt ?? new Date()) : null,
        },
      }),
      // Sutunun tamami yeniden numaralanir; filtreyle gizlenen gorevler eski sirasini korur.
      ...orderedIds.map((id, index) =>
        prisma.task.update({ where: { id }, data: { position: index + 1 } }),
      ),
    ]);

    if (task.status !== status) {
      await notifyTaskStatusChanged({
        assigneeId: task.assigneeId,
        actor: { id: user.id, name: user.name },
        projectId: task.projectId,
        taskId,
        taskRef: `${task.project.key}-${task.number}`,
        title: task.title,
        statusLabel: STATUS_LABELS[status],
      });
    }

    // Kanban tasima: sutun degistiyse durum kaydi, ayni sutunda siralama ise kayit uretmez.
    if (task.status !== status) {
      await logActivity({
        actorId: user.id,
        action: "TASK_MOVED",
        projectId: task.projectId,
        taskId,
        meta: { field: "status", from: task.status, to: status },
      });
    }

    revalidatePath(`/projects/${task.projectId}`);
    emitToProject(task.projectId, "task:updated", { taskId, actorId: user.id });
    return { ok: true };
  } catch (err) {
    if (err instanceof AccessError) return { ok: false, error: err.message };
    throw err;
  }
}
