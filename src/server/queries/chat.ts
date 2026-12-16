import { prisma } from "@/lib/prisma";
import { avatarUrl } from "@/lib/uploads";

export const MESSAGE_PAGE_SIZE = 50;

export type ChatAttachment = {
  id: string;
  fileName: string;
  mimeType: string;
  size: number;
  uploaderId: string;
};

/** Istemciye giden mesaj bicimi (tarihler ISO metin). */
export type ChatMessage = {
  id: string;
  body: string;
  createdAt: string;
  author: { id: string; name: string; avatar: string | null };
  attachments: ChatAttachment[];
};

export type MessagePage = {
  messages: ChatMessage[];
  /** Daha eski mesaj var mi? */
  hasMore: boolean;
  /** Bir sonraki sayfa icin imlec (en eski yuklenen mesajin id'si). */
  cursor: string | null;
};

const MESSAGE_INCLUDE = {
  author: { select: { id: true, name: true, avatarPath: true } },
  attachments: {
    select: { id: true, fileName: true, mimeType: true, size: true, uploaderId: true },
    orderBy: { createdAt: "asc" },
  },
} as const;

type MessageRow = {
  id: string;
  body: string;
  createdAt: Date;
  author: { id: string; name: string; avatarPath: string | null };
  attachments: ChatAttachment[];
};

function toChatMessage(row: MessageRow): ChatMessage {
  return {
    id: row.id,
    body: row.body,
    createdAt: row.createdAt.toISOString(),
    author: {
      id: row.author.id,
      name: row.author.name,
      avatar: avatarUrl(row.author.avatarPath),
    },
    attachments: row.attachments,
  };
}

/** Proje sohbet kanali; yoksa olusturulur (proje basina tek kanal, DB'de unique). */
export async function getOrCreateProjectChannel(projectId: string, projectName: string) {
  const existing = await prisma.channel.findUnique({ where: { projectId } });
  if (existing) return existing;
  try {
    return await prisma.channel.create({ data: { projectId, name: projectName } });
  } catch {
    // Ayni anda iki istek olusturmaya calistiysa mevcut kanal doner.
    return prisma.channel.findUniqueOrThrow({ where: { projectId } });
  }
}

/** En yeni sayfa; `cursor` verilirse ondan eskiler. Sonuc her zaman kronolojik sirada. */
export async function loadMessagePage(
  channelId: string,
  cursor?: string | null,
): Promise<MessagePage> {
  const rows = await prisma.channelMessage.findMany({
    where: { channelId, deletedAt: null },
    include: MESSAGE_INCLUDE,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: MESSAGE_PAGE_SIZE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });

  const hasMore = rows.length > MESSAGE_PAGE_SIZE;
  const page = hasMore ? rows.slice(0, MESSAGE_PAGE_SIZE) : rows;
  const oldest = page[page.length - 1];

  return {
    messages: page.map(toChatMessage).reverse(),
    hasMore,
    cursor: oldest?.id ?? null,
  };
}

/** Belirtilen mesajdan sonrakiler (socket olayi geldiginde). */
export async function loadMessagesAfter(
  channelId: string,
  afterId: string | null,
): Promise<ChatMessage[]> {
  if (!afterId) return (await loadMessagePage(channelId)).messages;

  const rows = await prisma.channelMessage.findMany({
    where: { channelId, deletedAt: null },
    include: MESSAGE_INCLUDE,
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    cursor: { id: afterId },
    skip: 1,
    take: 200,
  });
  return rows.map(toChatMessage);
}

export async function loadMessage(messageId: string) {
  return prisma.channelMessage.findUnique({
    where: { id: messageId },
    select: {
      id: true,
      body: true,
      authorId: true,
      deletedAt: true,
      channel: { select: { id: true, projectId: true } },
    },
  });
}

/** Kullanicinin okumadigi mesaj sayilari (proje id -> adet). */
export async function unreadCounts(
  userId: string,
  projectIds: string[],
): Promise<Map<string, number>> {
  if (projectIds.length === 0) return new Map();

  const channels = await prisma.channel.findMany({
    where: { projectId: { in: projectIds } },
    select: { id: true, projectId: true },
  });
  if (channels.length === 0) return new Map();

  const members = await prisma.channelMember.findMany({
    where: { userId, channelId: { in: channels.map((c) => c.id) } },
    select: { channelId: true, lastReadAt: true },
  });
  const lastRead = new Map(members.map((m) => [m.channelId, m.lastReadAt]));

  // Kanal sayisi projeler kadar (az); her biri icin tek sayim sorgusu yeterli.
  const counts = await Promise.all(
    channels.map(async (channel) => {
      const since = lastRead.get(channel.id) ?? null;
      const count = await prisma.channelMessage.count({
        where: {
          channelId: channel.id,
          deletedAt: null,
          authorId: { not: userId },
          ...(since ? { createdAt: { gt: since } } : {}),
        },
      });
      return [channel.projectId as string, count] as const;
    }),
  );

  return new Map(counts);
}

export async function unreadCountForProject(userId: string, projectId: string): Promise<number> {
  return (await unreadCounts(userId, [projectId])).get(projectId) ?? 0;
}

/** Kanali okundu isaretler (kullanici basina lastReadAt). */
export async function markChannelRead(channelId: string, userId: string): Promise<void> {
  const now = new Date();
  await prisma.channelMember.upsert({
    where: { channelId_userId: { channelId, userId } },
    create: { channelId, userId, lastReadAt: now },
    update: { lastReadAt: now },
  });
}
