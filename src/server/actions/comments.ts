"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { AccessError, assertProjectWritable } from "@/lib/dal";
import { extractMentionIds } from "@/lib/mentions";
import {
  createCommentSchema,
  taskAttachmentSchema,
  updateCommentSchema,
} from "@/lib/validation/comments";
import { collectFiles, removeAttachmentFiles, saveAttachments } from "@/server/attachments";
import { emitToProject } from "@/server/realtime";
import { notifyMentions } from "@/server/notifications";
import { logActivity } from "@/server/activity";

export type CommentState = {
  ok?: boolean;
  error?: string;
  message?: string;
  /** Her yanitta degisir: istemci formu bu anahtarla yeniden kurar (React 19 formu sifirlar). */
  stamp?: number;
  /** Hata halinde yazilan metin geri verilir ki kullanici kaybetmesin. */
  body?: string;
};

function fail(error: string, body?: string): CommentState {
  return { error, stamp: Date.now(), body };
}

function done(message: string): CommentState {
  return { ok: true, message, stamp: Date.now() };
}

function issue(error: { issues: { message: string }[] }): string {
  return error.issues[0]?.message ?? "Geçersiz bilgiler.";
}

function accessMessage(err: unknown): string {
  if (err instanceof AccessError) return err.message;
  throw err;
}

async function loadTaskForComment(taskId: string) {
  return prisma.task.findUnique({
    where: { id: taskId },
    select: { id: true, projectId: true, number: true, project: { select: { key: true } } },
  });
}

// ---------- Yorumlar ----------

export async function createCommentAction(
  _prev: CommentState,
  formData: FormData,
): Promise<CommentState> {
  const raw = String(formData.get("body") ?? "");
  const parsed = createCommentSchema.safeParse({
    taskId: formData.get("taskId") ?? "",
    body: raw,
  });
  if (!parsed.success) return fail(issue(parsed.error), raw);

  const files = collectFiles(formData);
  if (!parsed.data.body && files.length === 0) {
    return fail("Yorum boş olamaz; metin yazın veya dosya ekleyin.", raw);
  }

  try {
    const task = await loadTaskForComment(parsed.data.taskId);
    if (!task) return fail("Görev bulunamadı.", raw);
    const { user } = await assertProjectWritable(task.projectId);

    const saved = files.length > 0 ? await saveAttachments(files, user.id) : { attachments: [] };
    if ("error" in saved) return fail(saved.error, raw);

    try {
      await prisma.comment.create({
        data: {
          taskId: task.id,
          authorId: user.id,
          body: parsed.data.body,
          attachments: { create: saved.attachments },
        },
      });
    } catch (err) {
      await removeAttachmentFiles(saved.attachments.map((a) => a.storedName));
      throw err;
    }

    await notifyMentions({
      text: parsed.data.body,
      actor: user,
      projectId: task.projectId,
      taskId: task.id,
      title: `${user.name} sizi ${task.project.key}-${task.number} görevinde etiketledi`,
      link: `/projects/${task.projectId}/tasks/${task.id}`,
    });

    await logActivity({
      actorId: user.id,
      action: "COMMENT_ADDED",
      projectId: task.projectId,
      taskId: task.id,
    });

    revalidatePath(`/projects/${task.projectId}`);
    emitToProject(task.projectId, "comment:created", { taskId: task.id, actorId: user.id });
    return done("Yorum eklendi.");
  } catch (err) {
    return fail(accessMessage(err), raw);
  }
}

export async function updateCommentAction(
  _prev: CommentState,
  formData: FormData,
): Promise<CommentState> {
  const raw = String(formData.get("body") ?? "");
  const parsed = updateCommentSchema.safeParse({
    commentId: formData.get("commentId") ?? "",
    body: raw,
  });
  if (!parsed.success) return fail(issue(parsed.error), raw);
  if (!parsed.data.body) return fail("Yorum boş olamaz.", raw);

  try {
    const comment = await prisma.comment.findUnique({
      where: { id: parsed.data.commentId },
      select: {
        id: true,
        authorId: true,
        body: true,
        task: {
          select: { id: true, projectId: true, number: true, project: { select: { key: true } } },
        },
      },
    });
    if (!comment) return fail("Yorum bulunamadı.", raw);

    const { user } = await assertProjectWritable(comment.task.projectId);
    // Yorumu yalnizca sahibi veya yonetici duzenleyebilir.
    if (comment.authorId !== user.id && user.role !== "ADMIN") {
      return fail("Yorumu yalnızca sahibi veya yönetici düzenleyebilir.", raw);
    }

    await prisma.comment.update({
      where: { id: comment.id },
      data: { body: parsed.data.body, editedAt: new Date() },
    });

    // Yalnizca yeni eklenen mention'lar bildirim alir.
    await notifyMentions({
      text: parsed.data.body,
      actor: user,
      projectId: comment.task.projectId,
      taskId: comment.task.id,
      title: `${user.name} sizi ${comment.task.project.key}-${comment.task.number} görevinde etiketledi`,
      link: `/projects/${comment.task.projectId}/tasks/${comment.task.id}`,
      alreadyMentioned: extractMentionIds(comment.body),
    });

    await logActivity({
      actorId: user.id,
      action: "COMMENT_EDITED",
      projectId: comment.task.projectId,
      taskId: comment.task.id,
    });

    revalidatePath(`/projects/${comment.task.projectId}`);
    emitToProject(comment.task.projectId, "comment:updated", {
      taskId: comment.task.id,
      actorId: user.id,
    });
    return done("Yorum güncellendi.");
  } catch (err) {
    return fail(accessMessage(err), raw);
  }
}

export async function deleteCommentAction(commentId: string): Promise<void> {
  const comment = await prisma.comment.findUnique({
    where: { id: commentId },
    select: {
      id: true,
      authorId: true,
      task: { select: { id: true, projectId: true } },
      attachments: { select: { storedName: true } },
    },
  });
  if (!comment) throw new AccessError("Yorum bulunamadı.");

  const { user } = await assertProjectWritable(comment.task.projectId);
  if (comment.authorId !== user.id && user.role !== "ADMIN") {
    throw new AccessError("Yorumu yalnızca sahibi veya yönetici silebilir.");
  }

  await prisma.comment.delete({ where: { id: comment.id } });
  await removeAttachmentFiles(comment.attachments.map((a) => a.storedName));
  await logActivity({
    actorId: user.id,
    action: "COMMENT_DELETED",
    projectId: comment.task.projectId,
    taskId: comment.task.id,
  });
  revalidatePath(`/projects/${comment.task.projectId}`);
  emitToProject(comment.task.projectId, "comment:deleted", { actorId: user.id });
}

// ---------- Gorev ekleri ----------

export async function uploadTaskFilesAction(
  _prev: CommentState,
  formData: FormData,
): Promise<CommentState> {
  const parsed = taskAttachmentSchema.safeParse({ taskId: formData.get("taskId") ?? "" });
  if (!parsed.success) return fail(issue(parsed.error));

  const files = collectFiles(formData);
  if (files.length === 0) return fail("Dosya seçin.");

  try {
    const task = await loadTaskForComment(parsed.data.taskId);
    if (!task) return fail("Görev bulunamadı.");
    const { user } = await assertProjectWritable(task.projectId);

    const saved = await saveAttachments(files, user.id);
    if ("error" in saved) return fail(saved.error);

    try {
      await prisma.attachment.createMany({
        data: saved.attachments.map((attachment) => ({ ...attachment, taskId: task.id })),
      });
    } catch (err) {
      await removeAttachmentFiles(saved.attachments.map((a) => a.storedName));
      throw err;
    }

    await logActivity(
      saved.attachments.map((attachment) => ({
        actorId: user.id,
        action: "ATTACHMENT_ADDED" as const,
        projectId: task.projectId,
        taskId: task.id,
        meta: { subject: attachment.fileName },
      })),
    );

    revalidatePath(`/projects/${task.projectId}`);
    emitToProject(task.projectId, "task:updated", { taskId: task.id, actorId: user.id });
    return done(saved.attachments.length === 1 ? "Dosya eklendi." : "Dosyalar eklendi.");
  } catch (err) {
    return fail(accessMessage(err));
  }
}

export async function deleteAttachmentAction(attachmentId: string): Promise<void> {
  const attachment = await prisma.attachment.findUnique({
    where: { id: attachmentId },
    select: {
      id: true,
      storedName: true,
      fileName: true,
      taskId: true,
      uploaderId: true,
      task: { select: { projectId: true } },
      comment: { select: { authorId: true, task: { select: { projectId: true } } } },
    },
  });
  const projectId = attachment?.task?.projectId ?? attachment?.comment?.task.projectId ?? null;
  if (!attachment || !projectId) throw new AccessError("Dosya bulunamadı.");

  const { user, isOwner } = await assertProjectWritable(projectId);
  // Dosyayi yukleyen, yorum sahibi, proje sahibi veya yonetici silebilir.
  const canDelete =
    attachment.uploaderId === user.id ||
    attachment.comment?.authorId === user.id ||
    isOwner ||
    user.role === "ADMIN";
  if (!canDelete) throw new AccessError("Bu dosyayı silme yetkiniz yok.");

  await prisma.attachment.delete({ where: { id: attachment.id } });
  await removeAttachmentFiles([attachment.storedName]);
  await logActivity({
    actorId: user.id,
    action: "ATTACHMENT_REMOVED",
    projectId,
    taskId: attachment.taskId,
    meta: { subject: attachment.fileName },
  });
  revalidatePath(`/projects/${projectId}`);
  emitToProject(projectId, "task:updated", { actorId: user.id });
}
