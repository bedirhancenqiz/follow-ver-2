import { actAs } from "../setup/app-env";
import { afterAll, beforeEach, describe as vitestDescribe, expect, it } from "vitest";

// Gercek PostgreSQL ister; yoksa sessizce atlanir.
const describe = vitestDescribe.skipIf(!process.env.TEST_DATABASE_URL);
import { db, resetDb, seedWorld, type Seeded } from "../setup/fixtures";
import { deleteUserAction, setUserActiveAction } from "@/server/actions/users";
import { deleteProjectAction } from "@/server/actions/projects";
import { deleteTaskAction } from "@/server/actions/tasks";

/** Silme islemleri (docs/YETKI-MATRISI.md bolum 8 "Kullanici silme", bolum 1 ve 3). */

let world: Seeded;

beforeEach(async () => {
  await resetDb();
  world = await seedWorld();
});

afterAll(async () => {
  await db.$disconnect();
});

describe("kullanıcı silme", () => {
  it("MEMBER kullanıcı silemez", async () => {
    actAs(world.users.alice.id);
    await expect(deleteUserAction(world.users.bob.id)).rejects.toMatchObject({ to: "/" });
    expect((await db.user.findUniqueOrThrow({ where: { id: world.users.bob.id } })).deletedAt).toBe(
      null,
    );
  });

  it("ADMIN kendini silemez", async () => {
    actAs(world.users.admin.id);
    await expect(deleteUserAction(world.users.admin.id)).rejects.toThrow("Kendi hesabınızı");
  });

  it("silinen hesap kapanır, üyelikleri gider, içeriği kalır, e-posta serbest kalır", async () => {
    await db.comment.create({
      data: { taskId: world.taskA.id, authorId: world.users.bob.id, body: "Bob'un yorumu" },
    });
    const team = await db.team.create({
      data: { name: "Yazılım", members: { create: [{ userId: world.users.bob.id }] } },
    });

    actAs(world.users.admin.id);
    await deleteUserAction(world.users.bob.id);

    const bob = await db.user.findUniqueOrThrow({ where: { id: world.users.bob.id } });
    expect(bob.deletedAt).not.toBe(null);
    expect(bob.isActive).toBe(false);
    expect(bob.email).not.toBe("bob@test.local");
    expect(bob.name).toBe("Bob Demir");
    expect(await db.projectMember.count({ where: { userId: bob.id } })).toBe(0);
    expect(await db.teamMember.count({ where: { teamId: team.id } })).toBe(0);
    // Olusturdugu gorev ve yorumu durur; gorev artik kimseye atanmamistir.
    const task = await db.task.findUniqueOrThrow({ where: { id: world.taskA.id } });
    expect(task.createdById).toBe(bob.id);
    expect(task.assigneeId).toBe(null);
    expect(await db.comment.count({ where: { authorId: bob.id } })).toBe(1);
    // Ayni e-posta ile yeni hesap acilabilir.
    await expect(
      db.user.create({ data: { name: "Yeni Bob", email: "bob@test.local", passwordHash: "x" } }),
    ).resolves.toBeTruthy();
    // Silinmis hesap yeniden aktiflestirilemez.
    await expect(setUserActiveAction(bob.id, true)).rejects.toThrow("Kullanıcı bulunamadı");
    await expect(deleteUserAction(bob.id)).rejects.toThrow("Kullanıcı bulunamadı");
  });

  it("tek sahibi olduğu proje silen yöneticiye devredilir", async () => {
    actAs(world.users.admin.id);
    await deleteUserAction(world.users.charlie.id);
    const owners = await db.projectMember.findMany({
      where: { projectId: world.projectB.id, role: "OWNER" },
    });
    expect(owners.map((m) => m.userId)).toEqual([world.users.admin.id]);
  });
});

describe("görev ve proje silme", () => {
  it("OWNER başkasının görevini siler", async () => {
    actAs(world.users.alice.id);
    await expect(deleteTaskAction(world.taskA.id)).rejects.toMatchObject({
      to: `/projects/${world.projectA.id}`,
    });
    expect(await db.task.count({ where: { id: world.taskA.id } })).toBe(0);
  });

  it("OWNER projeyi içeriğiyle birlikte siler; MEMBER silemez", async () => {
    actAs(world.users.bob.id);
    await expect(deleteProjectAction(world.projectA.id)).rejects.toThrow("proje sahibi");
    expect(await db.project.count({ where: { id: world.projectA.id } })).toBe(1);

    actAs(world.users.charlie.id);
    await expect(deleteProjectAction(world.projectB.id)).rejects.toMatchObject({
      to: "/projects",
    });
    expect(await db.project.count({ where: { id: world.projectB.id } })).toBe(0);
    expect(await db.task.count({ where: { id: world.taskB.id } })).toBe(0);
    expect(await db.channelMessage.count({ where: { id: world.messageB.id } })).toBe(0);
  });
});
