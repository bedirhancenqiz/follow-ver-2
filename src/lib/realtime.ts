/**
 * Socket.io olay adlari ve oda ismi — hem sunucu hem istemci import eder (saf modul).
 * Olaylar veri tasimaz; istemci olayi alinca sunucudan taze veriyi yeniden ceker.
 */

export const PROJECT_EVENTS = [
  "task:created",
  "task:updated",
  "task:deleted",
  "comment:created",
  "comment:updated",
  "comment:deleted",
] as const;

export type ProjectEvent = (typeof PROJECT_EVENTS)[number];

export type ProjectEventPayload = {
  projectId: string;
  taskId?: string;
  /** Degisikligi yapan kullanici; istemci kendi islemini iki kez islemesin diye. */
  actorId: string;
};

export const SUBSCRIBE_EVENT = "project:subscribe";

/** Sohbet: yeni mesaj bildirimi (icerik tasimaz, istemci mesaji sunucudan ceker). */
export const MESSAGE_EVENT = "message:created";
export type MessageEventPayload = { projectId: string; messageId: string; authorId: string };

/** Sohbet: mesaj silindi (icerik tasimaz; istemci listedeki satiri cikarir). */
export const MESSAGE_DELETED_EVENT = "message:deleted";
export type MessageDeletedPayload = { projectId: string; messageId: string; actorId: string };

/** Sohbet: "yazıyor..." bilgisi. Istemci gonderir, sunucu odadaki digerlerine iletir. */
export const TYPING_EVENT = "chat:typing";
export type TypingPayload = { projectId: string; userId: string; name: string };

/**
 * Bildirim: kullaniciya ozel odaya gonderilir. Icerik tasimaz; istemci zil menusunu
 * sunucudan tazeler (yetki kontrolu tek yerde, sorgu katmaninda kalir).
 */
export const NOTIFICATION_EVENT = "notification:created";
export type NotificationEventPayload = { actorId: string | null };

export function projectRoom(projectId: string): string {
  return `project:${projectId}`;
}

export function userRoom(userId: string): string {
  return `user:${userId}`;
}
