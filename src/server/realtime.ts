import type { IncomingMessage, Server as HttpServer } from "node:http";
import { getToken } from "@auth/core/jwt";
import { Server as IOServer } from "socket.io";
import { prisma } from "@/lib/prisma";
import { log } from "@/lib/log";
import {
  MESSAGE_EVENT,
  NOTIFICATION_EVENT,
  SUBSCRIBE_EVENT,
  TYPING_EVENT,
  projectRoom,
  userRoom,
  type NotificationEventPayload,
  type ProjectEvent,
  type ProjectEventPayload,
  type TypingPayload,
} from "@/lib/realtime";

/**
 * Socket.io sunucusu Next.js ile ayni HTTP sunucusuna (ve porta) baglanir.
 * Ornek globalThis uzerinde tutulur: custom server (server.ts) ile Next'in kendi
 * paketi ayri modul ornekleri olusturur, ikisi de ayni surecte bu referansi paylasir.
 */
type RealtimeGlobal = { __followIo?: IOServer };
const realtimeGlobal = globalThis as unknown as RealtimeGlobal;

type SocketData = { userId: string; userName: string; projectIds: Set<string> };

export function getIo(): IOServer | null {
  return realtimeGlobal.__followIo ?? null;
}

/** Projenin odasindaki herkese olay yayinlar. Socket sunucusu yoksa sessizce gecer. */
export function emitToProject(
  projectId: string,
  event: ProjectEvent,
  payload: Omit<ProjectEventPayload, "projectId">,
): void {
  const io = getIo();
  if (!io) return;
  io.to(projectRoom(projectId)).emit(event, {
    projectId,
    ...payload,
  } satisfies ProjectEventPayload);
}

/** Bildirim alan kullanicilarin kendi odalarina haber verir (zil menusu tazelenir). */
export function emitNotification(userIds: string[], actorId: string | null): void {
  const io = getIo();
  if (!io || userIds.length === 0) return;
  const payload: NotificationEventPayload = { actorId };
  for (const userId of userIds) io.to(userRoom(userId)).emit(NOTIFICATION_EVENT, payload);
}

/** Sohbet mesaji bildirimi (ayri olay: proje sayfasini gereksiz yere tazelemez). */
export function emitMessage(projectId: string, messageId: string, authorId: string): void {
  const io = getIo();
  if (!io) return;
  io.to(projectRoom(projectId)).emit(MESSAGE_EVENT, { projectId, messageId, authorId });
}

/** Oturum cookie'sinden kullanici id'si. Guvenli cookie oneki iki ihtimal icin de denenir. */
async function userIdFromHandshake(req: IncomingMessage): Promise<string | null> {
  const secret = process.env.AUTH_SECRET;
  if (!secret) return null;

  const headers: Record<string, string> = {};
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === "string") headers[key] = value;
  }

  for (const secureCookie of [false, true]) {
    const token = await getToken({ req: { headers }, secret, secureCookie }).catch(() => null);
    const id = token?.id;
    if (typeof id === "string" && id) return id;
  }
  return null;
}

export function initRealtime(
  httpServer: HttpServer,
  options: { isRequestAllowed: (req: IncomingMessage) => boolean },
): IOServer {
  const existing = getIo();
  if (existing) return existing;

  const io = new IOServer(httpServer, {
    // Ag kisiti: Socket.io kendi isteklerini Next'ten once yakaladigi icin
    // server.ts'teki IP guard calismaz, ayni kontrol burada tekrarlanir.
    allowRequest: (req, callback) => callback(null, options.isRequestAllowed(req)),
    serveClient: false,
    // Sirket agi; baska origin'den baglanti beklenmez.
    cors: { origin: false },
  });

  io.use(async (socket, next) => {
    try {
      const userId = await userIdFromHandshake(socket.request);
      if (!userId) return next(new Error("unauthorized"));

      // Cookie tek basina yetmez: pasife alinan hesap baglanamaz.
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, name: true, isActive: true },
      });
      if (!user?.isActive) return next(new Error("unauthorized"));

      const memberships = await prisma.projectMember.findMany({
        where: { userId },
        select: { projectId: true },
      });
      const data: SocketData = {
        userId,
        userName: user.name,
        projectIds: new Set(memberships.map((m) => m.projectId)),
      };
      socket.data = data;
      next();
    } catch (err) {
      log.warn("socket kimlik doğrulama hatası", { err });
      next(new Error("unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    const data = socket.data as SocketData;
    // Kullanici yalnizca uyesi oldugu projelerin odalarina alinir.
    for (const projectId of data.projectIds) socket.join(projectRoom(projectId));
    // Kisisel oda: bildirimler yalnizca sahibine gider.
    socket.join(userRoom(data.userId));

    socket.on(SUBSCRIBE_EVENT, async (projectId: unknown) => {
      if (typeof projectId !== "string" || !projectId) return;
      if (data.projectIds.has(projectId)) {
        socket.join(projectRoom(projectId));
        return;
      }
      // Oturum acildiktan sonra eklenen uyelik: veritabanindan tekrar dogrulanir.
      const member = await prisma.projectMember.findUnique({
        where: { projectId_userId: { projectId, userId: data.userId } },
        select: { projectId: true },
      });
      if (!member) return;
      data.projectIds.add(projectId);
      socket.join(projectRoom(projectId));
    });

    // "Yazıyor..." yalnizca uye olunan projenin odasina, gonderen haric iletilir.
    socket.on(TYPING_EVENT, (projectId: unknown) => {
      if (typeof projectId !== "string" || !data.projectIds.has(projectId)) return;
      socket.to(projectRoom(projectId)).emit(TYPING_EVENT, {
        projectId,
        userId: data.userId,
        name: data.userName,
      } satisfies TypingPayload);
    });
  });

  realtimeGlobal.__followIo = io;
  return io;
}
