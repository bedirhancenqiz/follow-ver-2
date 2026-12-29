import { hash } from "bcryptjs";
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

/**
 * Testler kendi Prisma istemcisini kullanir (TEST_DATABASE_URL), uygulamanin
 * globalThis'teki istemcisini degil. Uygulama kodunu cagiran testler icin
 * DATABASE_URL de bu adrese ayarlanir (bkz. tests/setup/app-env.ts).
 */
const connectionString = process.env.TEST_DATABASE_URL!;
// Fixture istemcisinin havuzu kucuk tutulur: uygulamanin kendi havuzuyla birlikte acik baglanti
// sayisi, baglanti siniri dusuk test veritabanlarini (ör. `prisma dev`, sinir 10) asmasin.
// Sinir asilinca sunucu baglantiyi keser ve testler "Connection terminated" ile duser.
export const db = new PrismaClient({ adapter: new PrismaPg({ connectionString, max: 2 }) });

export type Seeded = Awaited<ReturnType<typeof seedWorld>>;

/** Her testten once tum tablolari bosaltir (FK sirasina dikkat). */
export async function resetDb(): Promise<void> {
  await db.$executeRawUnsafe(`
    TRUNCATE TABLE
      activity_logs, notifications, attachments, channel_messages, channel_members,
      channels, comments, task_tags, tasks, tags, team_members, teams, project_members, projects,
      password_reset_tokens, invitations, users
    RESTART IDENTITY CASCADE
  `);
}

/**
 * Yetki testlerinin ortak dunyasi:
 *
 *   proje A: owner=alice, uye=bob            (charlie YABANCI)
 *   proje B: owner=charlie                   (alice ve bob yabanci)
 *   arsivli proje: owner=alice, uye=bob
 *   admin: sistem yoneticisi, HICBIR projenin uyesi degil
 *   inactive: pasife alinmis kullanici
 */
export async function seedWorld() {
  const passwordHash = await hash("test-parola-123", 10);
  const mk = (name: string, email: string, role: "ADMIN" | "MEMBER" = "MEMBER") =>
    db.user.create({ data: { name, email, passwordHash, role, totpEnabled: true } });

  const [alice, bob, charlie, admin, inactive] = await Promise.all([
    mk("Alice Yılmaz", "alice@test.local"),
    mk("Bob Demir", "bob@test.local"),
    mk("Charlie Kaya", "charlie@test.local"),
    mk("Admin Kişi", "admin@test.local", "ADMIN"),
    db.user.create({
      data: {
        name: "Pasif Kişi",
        email: "pasif@test.local",
        passwordHash,
        role: "MEMBER",
        isActive: false,
        totpEnabled: true,
      },
    }),
  ]);

  const projectA = await db.project.create({
    data: {
      key: "AAA",
      name: "Proje A",
      createdById: alice.id,
      members: {
        create: [
          { userId: alice.id, role: "OWNER" },
          { userId: bob.id, role: "MEMBER" },
        ],
      },
    },
  });

  const projectB = await db.project.create({
    data: {
      key: "BBB",
      name: "Proje B",
      createdById: charlie.id,
      members: { create: [{ userId: charlie.id, role: "OWNER" }] },
    },
  });

  const archived = await db.project.create({
    data: {
      key: "ARC",
      name: "Arşivli Proje",
      isArchived: true,
      createdById: alice.id,
      members: {
        create: [
          { userId: alice.id, role: "OWNER" },
          { userId: bob.id, role: "MEMBER" },
        ],
      },
    },
  });

  // Proje A'da bob'un actigi bir gorev (silme yetkisi testleri icin)
  const taskA = await db.task.create({
    data: {
      projectId: projectA.id,
      number: 1,
      title: "A projesindeki görev",
      createdById: bob.id,
      assigneeId: bob.id,
      position: 1,
    },
  });

  // Proje B'de (yabanci projesi) bir gorev
  const taskB = await db.task.create({
    data: {
      projectId: projectB.id,
      number: 1,
      title: "B projesindeki gizli görev",
      createdById: charlie.id,
      position: 1,
    },
  });

  const commentB = await db.comment.create({
    data: { taskId: taskB.id, authorId: charlie.id, body: "B projesindeki gizli yorum" },
  });

  const attachmentB = await db.attachment.create({
    data: {
      taskId: taskB.id,
      uploaderId: charlie.id,
      fileName: "gizli.pdf",
      storedName: "00000000-0000-4000-8000-000000000001.pdf",
      mimeType: "application/pdf",
      size: 10,
    },
  });

  const channelB = await db.channel.create({
    data: {
      projectId: projectB.id,
      name: "genel",
      members: { create: [{ userId: charlie.id }] },
    },
  });

  const messageB = await db.channelMessage.create({
    data: { channelId: channelB.id, authorId: charlie.id, body: "B projesindeki gizli mesaj" },
  });

  const archivedTask = await db.task.create({
    data: {
      projectId: archived.id,
      number: 1,
      title: "Arşivli projedeki görev",
      createdById: alice.id,
      position: 1,
    },
  });

  return {
    users: { alice, bob, charlie, admin, inactive },
    projectA,
    projectB,
    archived,
    taskA,
    taskB,
    commentB,
    attachmentB,
    channelB,
    messageB,
    archivedTask,
  };
}
