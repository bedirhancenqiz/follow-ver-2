"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { AccessError, assertProjectMember, assertProjectWritable } from "@/lib/dal";
import { MENTION_PATTERN, mentionsToPlainText } from "@/lib/mentions";
import { sendMessageSchema } from "@/lib/validation/chat";
import { logActivity } from "@/server/activity";
import { collectFiles, removeAttachmentFiles, saveAttachments } from "@/server/attachments";
import { notifyAssignee, notifyMentions } from "@/server/notifications";
import { emitMessage, emitToProject } from "@/server/realtime";
import { createTaskWithNextNumber, firstMentionedMember } from "@/server/tasks";

/** Mesajin basindaki mention'lar ("@Ali @Ayşe raporu hazırla" -> "raporu hazırla"). */
const LEADING_MENTIONS = new RegExp(String.raw`^(?:\s*${MENTION_PATTERN}[\s,:]*)+`);
import {
  getOrCreateProjectChannel,
  loadMessage,
  loadMessagePage,
  loadMessagesAfter,
  markChannelRead,
  type ChatMessage,
  type MessagePage,
} from "@/server/queries/chat";

export type ChatState = {
  ok?: boolean;
  error?: string;
  /** Her yanitta degisir; istemci formu bu anahtarla yeniden kurar. */
  stamp?: number;
  /** Hata halinde yazilan metin geri verilir. */
  body?: string;
  /** Basarida gonderilen mesaj (istemci hemen listeye ekler). */
  message?: ChatMessage;
};

function fail(error: string, body?: string): ChatState {
  return { error, stamp: Date.now(), body };
}

function accessMessage(err: unknown): string {
  if (err instanceof AccessError) return err.message;
  throw err;
}

/** Sohbet okuma erisimi: proje uyeligi (arsivli projede de okunabilir). */
async function readableChannel(projectId: string) {
  const access = await assertProjectMember(projectId);
  const channel = await getOrCreateProjectChannel(projectId, access.project.name);
  return { access, channel };
}

export async function sendMessageAction(_prev: ChatState, formData: FormData): Promise<ChatState> {
  const raw = String(formData.get("body") ?? "");
  const parsed = sendMessageSchema.safeParse({
    projectId: formData.get("projectId") ?? "",
    body: raw,
  });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Geçersiz mesaj.", raw);

  const files = collectFiles(formData);
  if (!parsed.data.body && files.length === 0) {
    return fail("Mesaj boş olamaz; metin yazın veya dosya ekleyin.", raw);
  }

  try {
    const { user, project } = await assertProjectWritable(parsed.data.projectId);
    const channel = await getOrCreateProjectChannel(project.id, project.name);

    const saved = files.length > 0 ? await saveAttachments(files, user.id) : { attachments: [] };
    if ("error" in saved) return fail(saved.error, raw);

    let messageId: string;
    try {
      const created = await prisma.channelMessage.create({
        data: {
          channelId: channel.id,
          authorId: user.id,
          body: parsed.data.body,
          attachments: { create: saved.attachments },
        },
        select: { id: true },
      });
      messageId = created.id;
    } catch (err) {
      await removeAttachmentFiles(saved.attachments.map((a) => a.storedName));
      throw err;
    }

    await notifyMentions({
      text: parsed.data.body,
      actor: user,
      projectId: project.id,
      title: `${user.name} sizi ${project.name} sohbetinde etiketledi`,
      link: `/projects/${project.id}/chat#m-${messageId}`,
    });

    // Gonderen icin kanal okundu sayilir.
    await markChannelRead(channel.id, user.id);
    emitMessage(project.id, messageId, user.id);
    revalidatePath("/projects");

    const messages = await loadMessagesAfter(channel.id, null);
    return {
      ok: true,
      stamp: Date.now(),
      message: messages.find((m) => m.id === messageId),
    };
  } catch (err) {
    return fail(accessMessage(err), raw);
  }
}

/**
 * Okuma action'lari istemciden arka planda (socket olayi, kaydirma) cagrilir; uyeligi
 * dusen kullanicida firlatmak yakalanmamis hata uretirdi. Yabanciya bos sonuc doner,
 * kanalin varligi veya icerigi sizmaz.
 */
async function readableChannelOrNull(projectId: string) {
  try {
    return await readableChannel(projectId);
  } catch (err) {
    if (err instanceof AccessError) return null;
    throw err;
  }
}

/** Sonsuz kaydirma: imlecten eski 50 mesaj. */
export async function loadOlderMessagesAction(
  projectId: string,
  cursor: string | null,
): Promise<MessagePage> {
  const readable = await readableChannelOrNull(projectId);
  if (!readable) return { messages: [], hasMore: false, cursor: null };
  return loadMessagePage(readable.channel.id, cursor);
}

/** Socket olayindan sonra: son bilinen mesajdan yenileri. */
export async function loadNewMessagesAction(
  projectId: string,
  afterId: string | null,
): Promise<ChatMessage[]> {
  const readable = await readableChannelOrNull(projectId);
  if (!readable) return [];
  return loadMessagesAfter(readable.channel.id, afterId);
}

export async function markChannelReadAction(projectId: string): Promise<void> {
  const readable = await readableChannelOrNull(projectId);
  if (!readable) return;
  await markChannelRead(readable.channel.id, readable.access.user.id);
  // Proje listesindeki okunmamış rozeti tazelensin.
  revalidatePath("/projects");
}

/** Mesajdan görev: metin başlık olur, açıklamada mesaja bağlantı kalır. */
export async function createTaskFromMessageAction(
  messageId: string,
): Promise<{ ok: true; projectId: string; taskId: string } | { ok: false; error: string }> {
  try {
    const message = await loadMessage(messageId);
    const projectId = message?.channel.projectId ?? null;
    if (!message || !projectId) return { ok: false, error: "Mesaj bulunamadı." };

    const { user, project } = await assertProjectWritable(projectId);

    // "@Ali raporu hazırla": mesajda etiketlenen ilk uye gorevi alir. Mention bildirimi mesaj
    // gonderilirken zaten yazildi; burada atanan kisiye atama bildirimi + e-postasi gider.
    const assigneeId = await firstMentionedMember(projectId, message.body);

    // Baslikta markdown isaretleri gorunmesin (aciklamada orijinal metin korunur). Bastaki
    // mention'lar atamayi anlatir; basliga "@Ali" olarak tasinmaz.
    const plain = mentionsToPlainText(message.body.replace(LEADING_MENTIONS, ""))
      .replace(/[*_`>#]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!plain) return { ok: false, error: "Boş mesajdan görev oluşturulamaz." };
    const title = plain.length > 120 ? `${plain.slice(0, 119)}…` : plain;

    const task = await createTaskWithNextNumber({
      projectId,
      title,
      description: `${message.body}\n\n[Sohbet mesajı](/projects/${projectId}/chat#m-${message.id})`,
      assigneeId,
      status: "TODO",
      priority: "MEDIUM",
      startDate: null,
      dueDate: null,
      createdById: user.id,
      completedAt: null,
      tags: [],
    });
    const taskRef = `${project.key}-${task.number}`;

    if (assigneeId) {
      await notifyAssignee({
        assigneeId,
        actorId: user.id,
        actorName: user.name,
        projectId,
        projectName: project.name,
        taskId: task.id,
        taskRef,
        title,
        dueDate: null,
        priority: "MEDIUM",
      });
    }

    await logActivity({
      actorId: user.id,
      action: "TASK_CREATED",
      projectId,
      taskId: task.id,
      meta: { subject: `${taskRef} — ${title}` },
    });

    revalidatePath(`/projects/${projectId}`);
    emitToProject(projectId, "task:created", { taskId: task.id, actorId: user.id });
    return { ok: true, projectId: project.id, taskId: task.id };
  } catch (err) {
    return { ok: false, error: accessMessage(err) };
  }
}
