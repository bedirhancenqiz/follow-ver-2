import type { NotificationType } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/dal";

/** Zil menusunde gosterilen en yeni bildirim sayisi. */
export const NOTIFICATION_LIST_SIZE = 20;

export type NotificationItem = {
  id: string;
  type: NotificationType;
  title: string;
  body: string | null;
  link: string | null;
  createdAt: Date;
  readAt: Date | null;
  actor: { name: string; avatarPath: string | null } | null;
};

export type NotificationFeed = {
  items: NotificationItem[];
  unread: number;
};

/** Zil menusu: en yeni bildirimler + okunmamis sayisi. Yalnizca oturum sahibininkiler. */
export async function getNotificationFeed(): Promise<NotificationFeed> {
  const user = await requireUser();

  const [rows, unread] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: NOTIFICATION_LIST_SIZE,
      select: {
        id: true,
        type: true,
        title: true,
        body: true,
        link: true,
        createdAt: true,
        readAt: true,
        actor: { select: { name: true, avatarPath: true } },
      },
    }),
    prisma.notification.count({ where: { userId: user.id, readAt: null } }),
  ]);

  return { items: rows, unread };
}
