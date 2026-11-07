import Link from "next/link";
import { requireUser } from "@/lib/dal";
import {
  loadMyTasks,
  loadOwnedProjectIds,
  loadWorkload,
  type WorkloadRow,
} from "@/server/queries/dashboard";
import { loadRecentActivityForUser } from "@/server/queries/activity";
import { prisma } from "@/lib/prisma";
import { ActivityFeed } from "@/components/projects/activity-feed";
import { TaskMiniList } from "@/components/projects/task-mini-list";

const RECENT_ACTIVITY_LIMIT = 15;

export default async function HomePage() {
  const user = await requireUser();
  const isAdmin = user.role === "ADMIN";

  // Yonetici kisi basi yuku tum aktif projelerde gorur, proje sahibi yalnizca kendi projelerinde.
  const workloadProjectIds = isAdmin
    ? (
        await prisma.project.findMany({
          where: { isArchived: false },
          select: { id: true },
        })
      ).map((project) => project.id)
    : await loadOwnedProjectIds(user.id);

  const [myTasks, workload, activity] = await Promise.all([
    loadMyTasks(user.id),
    loadWorkload(workloadProjectIds),
    loadRecentActivityForUser(user.id, RECENT_ACTIVITY_LIMIT),
  ]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-zinc-900">Merhaba, {user.name}</h1>
        <Link
          href="/projects"
          className="text-sm text-zinc-600 underline underline-offset-2 hover:text-zinc-900"
        >
          Projelerim
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Açık görevim" value={myTasks.open.length} />
        <Stat label="Gecikmiş" value={myTasks.overdue.length} tone="red" />
        <Stat label="Bu hafta biten" value={myTasks.dueToday.length + myTasks.dueThisWeek.length} />
      </div>

      {myTasks.overdue.length > 0 && (
        <Card title="Gecikmiş görevler">
          <TaskMiniList tasks={myTasks.overdue} emptyText="Gecikmiş görev yok." showStatus />
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Bugün biten">
          <TaskMiniList tasks={myTasks.dueToday} emptyText="Bugün biten görev yok." showStatus />
        </Card>
        <Card title="Bu hafta biten">
          <TaskMiniList
            tasks={myTasks.dueThisWeek}
            emptyText="Bu hafta biten başka görev yok."
            showStatus
          />
        </Card>
      </div>

      <Card title="Bana atanan açık görevler">
        <TaskMiniList
          tasks={myTasks.open}
          emptyText="Size atanmış açık görev yok."
          showStatus
          limit={10}
        />
      </Card>

      {workloadProjectIds.length > 0 && (
        <Card
          title="Kişi başı açık iş"
          hint={isAdmin ? "Tüm aktif projeler" : "Sahibi olduğunuz projeler"}
        >
          <Workload rows={workload} />
        </Card>
      )}

      <Card title="Son aktiviteler">
        <ActivityFeed rows={activity} emptyText="Henüz aktivite yok." />
      </Card>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: "red" }) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white px-4 py-3">
      <p className="text-xs text-zinc-500">{label}</p>
      <p
        className={`mt-1 text-2xl font-semibold ${
          tone === "red" && value > 0 ? "text-red-600" : "text-zinc-900"
        }`}
      >
        {value}
      </p>
    </div>
  );
}

function Card({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-5">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-medium text-zinc-900">{title}</h2>
        {hint && <span className="text-xs text-zinc-500">{hint}</span>}
      </div>
      {children}
    </section>
  );
}

/** Yatay bar: en yuklu kisi tam genislik, digerleri ona oranli. */
function Workload({ rows }: { rows: WorkloadRow[] }) {
  if (rows.length === 0) {
    return <p className="py-4 text-sm text-zinc-500">Atanmış açık görev yok.</p>;
  }
  const max = Math.max(...rows.map((row) => row.open));

  return (
    <ul className="space-y-2">
      {rows.map((row) => (
        <li key={row.userId} className="flex items-center gap-3">
          <span className="w-32 shrink-0 truncate text-sm text-zinc-700">{row.name}</span>
          <span className="h-5 flex-1 overflow-hidden rounded bg-zinc-100">
            <span
              className="block h-full rounded bg-zinc-900"
              style={{ width: `${Math.round((row.open / max) * 100)}%` }}
            />
          </span>
          <span className="w-24 shrink-0 text-right text-xs text-zinc-600">
            {row.open} açık
            {row.overdue > 0 && <span className="text-red-600"> · {row.overdue} geç</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}
