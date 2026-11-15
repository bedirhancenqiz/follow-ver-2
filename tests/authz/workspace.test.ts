import { actAs } from "../setup/app-env";
import { afterAll, beforeEach, describe as vitestDescribe, expect, it } from "vitest";

// Yetki testleri gercek PostgreSQL ister; yoksa sessizce atlanir.
const describe = vitestDescribe.skipIf(!process.env.TEST_DATABASE_URL);
import { db, resetDb, seedWorld, type Seeded } from "../setup/fixtures";
import { AccessError, requireUser } from "@/lib/dal";
import { deleteTaskAction } from "@/server/actions/tasks";
import { loadMemberProjectIds } from "@/server/queries/dashboard";
import { loadCalendarOwners, loadCalendarTasks } from "@/server/queries/calendar";
import { loadTeamWorkload } from "@/server/queries/team";
import { EMPTY_WORKSPACE_FILTERS, loadWorkspaceTasks } from "@/server/queries/workspace";

/**
 * Proje-ustu sayfalar (/tasks, /calendar, /team) tek projeye bagli olmadigi icin
 * getProjectAccess()'ten gecmez; kapsam loadMemberProjectIds ile kurulur.
 * (docs/YETKI-MATRISI.md bolum 10)
 */

let world: Seeded;

beforeEach(async () => {
  await resetDb();
  world = await seedWorld();
  // Alice: projectA'nin sahibi, projectB'nin YABANCISI.
  actAs(world.users.alice.id);
});

afterAll(async () => {
  await db.$disconnect();
});

describe("projeler-arası görevler (matris 10)", () => {
  it("kapsam yalnızca arşivlenmemiş üyelik projeleridir", async () => {
    const ids = await loadMemberProjectIds(world.users.alice.id);
    expect(ids).toEqual([world.projectA.id]);
  });

  it("filtresiz liste yabancı projenin görevini içermez", async () => {
    const ids = await loadMemberProjectIds(world.users.alice.id);
    const tasks = await loadWorkspaceTasks(world.users.alice.id, ids, EMPTY_WORKSPACE_FILTERS);
    expect(tasks.map((t) => t.id)).toContain(world.taskA.id);
    expect(tasks.map((t) => t.id)).not.toContain(world.taskB.id);
  });

  it("?project=<yabancı proje> kapsamı GENİŞLETEMEZ: boş döner", async () => {
    const ids = await loadMemberProjectIds(world.users.alice.id);
    const tasks = await loadWorkspaceTasks(world.users.alice.id, ids, {
      ...EMPTY_WORKSPACE_FILTERS,
      project: world.projectB.id,
    });
    expect(tasks).toEqual([]);
  });

  it("?project=<üye olunan proje> yalnızca o projeyi döner", async () => {
    const ids = await loadMemberProjectIds(world.users.alice.id);
    const tasks = await loadWorkspaceTasks(world.users.alice.id, ids, {
      ...EMPTY_WORKSPACE_FILTERS,
      project: world.projectA.id,
    });
    expect(tasks.length).toBeGreaterThan(0);
    expect(tasks.every((t) => t.project.id === world.projectA.id)).toBe(true);
  });

  it("hiç üyeliği olmayan kullanıcı (sistem ADMIN'i dahil) görev görmez", async () => {
    const ids = await loadMemberProjectIds(world.users.admin.id);
    expect(ids).toEqual([]);
    await expect(
      loadWorkspaceTasks(world.users.admin.id, ids, EMPTY_WORKSPACE_FILTERS),
    ).resolves.toEqual([]);
  });
});

describe("takvim ve ekip (matris 10)", () => {
  it("takvim yabancı projenin görevini ve üyesini içermez", async () => {
    await db.task.update({
      where: { id: world.taskB.id },
      data: { dueDate: new Date(Date.UTC(2026, 8, 15)) },
    });
    await db.task.update({
      where: { id: world.taskA.id },
      data: { dueDate: new Date(Date.UTC(2026, 8, 15)) },
    });
    const ids = await loadMemberProjectIds(world.users.alice.id);
    const owners = await loadCalendarOwners(ids);
    const tasks = await loadCalendarTasks(ids, 2026, 8, owners);
    expect(tasks.map((t) => t.id)).toEqual([world.taskA.id]);
    expect([...owners.keys()]).not.toContain(world.users.charlie.id);
  });

  it("ekip yükü yalnızca üyelik projelerindeki kişileri sayar", async () => {
    const ids = await loadMemberProjectIds(world.users.alice.id);
    const rows = await loadTeamWorkload(ids);
    const userIds = rows.map((r) => r.id);
    expect(userIds).toContain(world.users.bob.id);
    expect(userIds).not.toContain(world.users.charlie.id);
  });
});

describe("arşivli projede silme (matris 3)", () => {
  it("görevi oluşturan sahip de arşivli projede silemez", async () => {
    await expect(deleteTaskAction(world.archivedTask.id)).rejects.toBeInstanceOf(AccessError);
    await expect(
      db.task.findUnique({ where: { id: world.archivedTask.id } }),
    ).resolves.not.toBeNull();
  });
});

describe("şifre değişince oturum düşer (matris 9)", () => {
  it("sessionVersion artınca eski oturum /logout'a yönlendirilir", async () => {
    await expect(requireUser()).resolves.toMatchObject({ id: world.users.alice.id });
    await db.user.update({
      where: { id: world.users.alice.id },
      data: { sessionVersion: { increment: 1 } },
    });
    await expect(requireUser()).rejects.toMatchObject({ to: "/logout?reason=expired" });
  });
});
