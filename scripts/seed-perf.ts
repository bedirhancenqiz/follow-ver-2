/**
 * Performans seed'i: 10.000 görevlik bir proje kurar ve liste/kanban sorgularını ölçer.
 *
 * Kullanım (follow/ içinde, postgres ayaktayken):
 *   npx tsx scripts/seed-perf.ts
 *   npx tsx scripts/seed-perf.ts --tasks 50000
 *
 * DATABASE_URL'i .env'den okur. ÜRETİM VERİTABANINDA ÇALIŞTIRMAYIN:
 * "perf-" anahtarlı yeni bir proje oluşturur ama yine de test ortamı içindir.
 */
import "../src/lib/env";
import { hash } from "bcryptjs";
import { prisma } from "../src/lib/prisma";
import { taskOrderBy, taskWhere, type TaskFilters } from "../src/lib/task-filters";
import type { TaskPriority, TaskStatus } from "../src/generated/prisma/client";

const arg = (name: string, fallback: number): number => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? Number(process.argv[i + 1]) : fallback;
};

const TASK_COUNT = arg("tasks", 10_000);
const MEMBER_COUNT = arg("members", 10);
const BATCH = 1_000;

const STATUSES: TaskStatus[] = ["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE", "CANCELLED"];
const PRIORITIES: TaskPriority[] = ["LOW", "MEDIUM", "HIGH", "URGENT"];

async function timed<T>(
  label: string,
  fn: () => Promise<T>,
): Promise<{ label: string; ms: number }> {
  // İlk çağrı planı ısıtır; ölçüm ikinci çağrıdan alınır.
  await fn();
  const start = performance.now();
  await fn();
  const ms = performance.now() - start;
  console.log(`  ${ms.toFixed(1).padStart(8)} ms  ${label}`);
  return { label, ms };
}

async function main() {
  const key = `PERF${Date.now().toString().slice(-4)}`;
  console.log(`> ${TASK_COUNT} görevlik proje kuruluyor (${key})…`);

  const passwordHash = await hash("perf-parola-123", 4);
  const owner = await prisma.user.create({
    data: { name: "Perf Sahip", email: `perf-owner-${Date.now()}@test.local`, passwordHash },
  });

  const members = await Promise.all(
    Array.from({ length: MEMBER_COUNT }, (_, i) =>
      prisma.user.create({
        data: { name: `Perf Üye ${i}`, email: `perf-${i}-${Date.now()}@test.local`, passwordHash },
      }),
    ),
  );

  const project = await prisma.project.create({
    data: {
      key,
      name: `Performans Projesi ${key}`,
      createdById: owner.id,
      members: {
        create: [
          { userId: owner.id, role: "OWNER" },
          ...members.map((m) => ({ userId: m.id, role: "MEMBER" as const })),
        ],
      },
    },
  });

  const tags = await Promise.all(
    ["hata", "özellik", "acil"].map((name, i) =>
      prisma.tag.create({
        data: { projectId: project.id, name, color: ["#ef4444", "#3b82f6", "#f59e0b"][i] },
      }),
    ),
  );

  const now = Date.now();
  for (let start = 0; start < TASK_COUNT; start += BATCH) {
    const rows = Array.from({ length: Math.min(BATCH, TASK_COUNT - start) }, (_, i) => {
      const n = start + i + 1;
      return {
        projectId: project.id,
        number: n,
        title: `Performans görevi ${n}`,
        description: n % 3 === 0 ? `Açıklama ${n}` : null,
        status: STATUSES[n % STATUSES.length],
        priority: PRIORITIES[n % PRIORITIES.length],
        position: n,
        assigneeId: n % 4 === 0 ? null : members[n % members.length].id,
        createdById: owner.id,
        // Görevlerin üçte birinin bitiş tarihi var, geçmiş ve gelecek karışık.
        dueDate: n % 3 === 0 ? new Date(now + (n % 60 == 0 ? -1 : 1) * n * 60_000) : null,
      };
    });
    await prisma.task.createMany({ data: rows });
    process.stdout.write(`\r  ${Math.min(start + BATCH, TASK_COUNT)}/${TASK_COUNT}`);
  }
  console.log("");

  // Etiketler: her 10. göreve bir etiket.
  const someTasks = await prisma.task.findMany({
    where: { projectId: project.id },
    select: { id: true, number: true },
    take: TASK_COUNT,
  });
  await prisma.taskTag.createMany({
    data: someTasks
      .filter((t) => t.number % 10 === 0)
      .map((t) => ({ taskId: t.id, tagId: tags[t.number % tags.length].id })),
    skipDuplicates: true,
  });

  console.log(`\n> Sorgu süreleri (${TASK_COUNT} görev, proje ${key}):\n`);

  const list = async (filters: TaskFilters, label: string) =>
    timed(label, () =>
      prisma.task.findMany({
        where: taskWhere(project.id, filters, owner.id),
        orderBy: taskOrderBy(filters.sort),
        take: 50,
        select: {
          id: true,
          number: true,
          title: true,
          status: true,
          priority: true,
          dueDate: true,
          assignee: { select: { id: true, name: true, avatarPath: true } },
          tags: { select: { tag: { select: { id: true, name: true, color: true } } } },
        },
      }),
    );

  const base: TaskFilters = {
    q: "",
    status: "",
    assignee: "",
    tag: "",
    from: "",
    to: "",
    sort: "updated",
  };
  const results = [
    await list(base, "liste — varsayılan sıralama (updatedAt)"),
    await list({ ...base, sort: "due" }, "liste — bitiş tarihine göre"),
    await list({ ...base, sort: "priority" }, "liste — önceliğe göre"),
    await list({ ...base, status: "TODO" }, "liste — durum filtresi"),
    await list({ ...base, assignee: members[0].id }, "liste — kişi filtresi"),
    await list({ ...base, tag: tags[0].id }, "liste — etiket filtresi"),
    await list({ ...base, from: "2020-01-01", to: "2030-12-31" }, "liste — tarih aralığı"),
    await timed("kanban — tüm sütunlar (CANCELLED hariç)", () =>
      prisma.task.findMany({
        where: { projectId: project.id, status: { not: "CANCELLED" } },
        orderBy: [{ status: "asc" }, { position: "asc" }],
        take: 500,
        select: { id: true, status: true, position: true, title: true },
      }),
    ),
    await timed("sayaç — proje görev sayısı", () =>
      prisma.task.count({ where: { projectId: project.id } }),
    ),
    await timed("dashboard — bana atanan açık görevler", () =>
      prisma.task.findMany({
        where: {
          assigneeId: members[0].id,
          status: { in: ["TODO", "IN_PROGRESS", "IN_REVIEW"] },
          project: { isArchived: false },
        },
        orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }],
        take: 100,
        select: { id: true, title: true, dueDate: true },
      }),
    ),
  ];

  const slow = results.filter((r) => r.ms > 200);
  console.log("");
  if (slow.length > 0) {
    console.log("> 200 ms üzerindeki sorgular (index gerekebilir):");
    for (const r of slow) console.log(`  - ${r.label}: ${r.ms.toFixed(0)} ms`);
  } else {
    console.log("> Tüm sorgular 200 ms altında.");
  }

  console.log(`\n> Temizlemek için:  DELETE FROM projects WHERE key = '${key}';`);
  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect();
  process.exit(1);
});
