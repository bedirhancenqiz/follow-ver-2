import { actAs } from "../setup/app-env";
import { afterAll, beforeEach, describe as vitestDescribe, expect, it } from "vitest";

// Gercek PostgreSQL ister; yoksa sessizce atlanir.
const describe = vitestDescribe.skipIf(!process.env.TEST_DATABASE_URL);
import { db, resetDb, seedWorld, type Seeded } from "../setup/fixtures";
import { createTeamAction, addTeamMemberAction } from "@/server/actions/teams";
import { createTaskAction } from "@/server/actions/tasks";

/** Birimler (docs/YETKI-MATRISI.md bolum 8): yalnizca ADMIN yonetir; birime atama bildirimi. */

let world: Seeded;

const form = (entries: Record<string, string>) => {
  const fd = new FormData();
  for (const [key, value] of Object.entries(entries)) fd.set(key, value);
  return fd;
};

beforeEach(async () => {
  await resetDb();
  world = await seedWorld();
});

afterAll(async () => {
  await db.$disconnect();
});

describe("birim yönetimi", () => {
  it("MEMBER birim oluşturamaz (ana sayfaya yönlendirilir)", async () => {
    actAs(world.users.alice.id);
    await expect(
      createTeamAction({}, form({ name: "Yazılım", color: "#1e40af", description: "" })),
    ).rejects.toMatchObject({ to: "/" });
    expect(await db.team.count()).toBe(0);
  });

  it("ADMIN birim oluşturur ve üye ekler", async () => {
    actAs(world.users.admin.id);
    const created = await createTeamAction(
      {},
      form({ name: "Yazılım", color: "#1e40af", description: "" }),
    );
    expect(created.ok).toBe(true);
    const team = await db.team.findUniqueOrThrow({ where: { name: "Yazılım" } });
    const added = await addTeamMemberAction(
      {},
      form({ teamId: team.id, userId: world.users.bob.id }),
    );
    expect(added.ok).toBe(true);
  });
});

describe("birime görev atama", () => {
  it("birimin projeye üye olan kişileri bildirim alır, yabancı üye almaz", async () => {
    const team = await db.team.create({
      data: {
        name: "Destek",
        members: {
          create: [{ userId: world.users.bob.id }, { userId: world.users.charlie.id }],
        },
      },
    });
    actAs(world.users.alice.id);
    const state = await createTaskAction(
      {},
      form({
        projectId: world.projectA.id,
        title: "Birime giden iş",
        description: "",
        assigneeId: "",
        teamId: team.id,
        status: "TODO",
        priority: "MEDIUM",
        startDate: "",
        dueDate: "",
      }),
    );
    expect(state.ok).toBe(true);
    const task = await db.task.findFirstOrThrow({ where: { title: "Birime giden iş" } });
    expect(task.teamId).toBe(team.id);
    expect(task.assigneeId).toBeNull();
    // bob proje A'nin uyesi: bildirim alir; charlie yabanci: almaz.
    expect(await db.notification.count({ where: { userId: world.users.bob.id } })).toBe(1);
    expect(await db.notification.count({ where: { userId: world.users.charlie.id } })).toBe(0);
  });

  it("var olmayan birim reddedilir", async () => {
    actAs(world.users.alice.id);
    const state = await createTaskAction(
      {},
      form({
        projectId: world.projectA.id,
        title: "Hayalet birim",
        description: "",
        assigneeId: "",
        teamId: "yok",
        status: "TODO",
        priority: "MEDIUM",
        startDate: "",
        dueDate: "",
      }),
    );
    expect(state.error).toMatch(/birim/);
  });
});
