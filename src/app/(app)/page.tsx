import Link from "next/link";
import { requireUser } from "@/lib/dal";
import { formatFullDateWithWeekday, startOfWeekUtc } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import {
  loadMemberProjectIds,
  loadMemberProjectProgress,
  loadOwnedProjectIds,
  loadPanelHighlights,
  loadWorkload,
  loadWorkspaceStats,
  type WorkloadRow,
} from "@/server/queries/dashboard";
import { loadRecentActivityForUser } from "@/server/queries/activity";
import { ActivityFeed } from "@/components/projects/activity-feed";
import { TaskMiniList } from "@/components/projects/task-mini-list";
import { OverviewTabs } from "@/components/layout/overview-tabs";

const RECENT_ACTIVITY_LIMIT = 15;

export default async function HomePage() {
  const user = await requireUser();
  const isAdmin = user.role === "ADMIN";
  const now = new Date();

  const memberProjectIds = await loadMemberProjectIds(user.id);
  // Yonetici kisi basi yuku tum aktif projelerde gorur, proje sahibi yalnizca kendi projelerinde.
  const workloadProjectIds = isAdmin
    ? (
        await prisma.project.findMany({
          where: { isArchived: false },
          select: { id: true },
        })
      ).map((project) => project.id)
    : await loadOwnedProjectIds(user.id);

  const [stats, highlights, progress, workload, activity, teamSize] = await Promise.all([
    loadWorkspaceStats(memberProjectIds, startOfWeekUtc(now)),
    loadPanelHighlights(memberProjectIds, user.id),
    loadMemberProjectProgress(memberProjectIds),
    loadWorkload(workloadProjectIds),
    loadRecentActivityForUser(user.id, RECENT_ACTIVITY_LIMIT),
    prisma.user.count({ where: { isActive: true } }),
  ]);

  return (
    <div className="flex flex-col">
      <OverviewTabs current="panel" isAdmin={isAdmin} />
      <header className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-[var(--color-divider)] pb-6">
        <div>
          <div className="text-[11px] tracking-[0.1em] text-[var(--color-accent)] uppercase">
            Genel bakış
          </div>
          <h1 className="font-heading text-[40px] leading-none font-extrabold">Panel</h1>
        </div>
        <div className="text-right text-[13px] text-[color-mix(in_srgb,var(--color-text)_55%,transparent)]">
          <div>{formatFullDateWithWeekday(now)}</div>
          <div>{teamSize} kişi</div>
        </div>
      </header>

      <div className="grid grid-cols-2 border-b-2 border-[var(--color-divider)] min-[901px]:grid-cols-4">
        <Stat label="Açık görev" value={stats.open} />
        <Stat label="Bugün teslim" value={stats.dueToday} />
        <Stat label="Gecikmiş" value={stats.overdue} alert={stats.overdue > 0} />
        <Stat label="Bu hafta biten" value={stats.doneThisWeek} />
      </div>

      <div className="grid gap-0 min-[901px]:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-3 border-[var(--color-divider)] px-0 py-6 min-[901px]:border-r-2 min-[901px]:pr-8">
          <div className="flex items-baseline justify-between">
            <h4 className="font-heading text-lg font-extrabold">Bana atanan görevler</h4>
            <Link href="/tasks" className="text-sm text-[var(--color-accent)] hover:underline">
              Tümü →
            </Link>
          </div>
          <TaskMiniList tasks={highlights} emptyText="Size atanmış açık görev yok." />

          <h4 className="font-heading mt-4 text-lg font-extrabold">Proje ilerlemesi</h4>
          <div className="flex flex-col gap-3">
            {progress.length === 0 ? (
              <p className="text-muted text-sm">Üyesi olduğunuz proje yok.</p>
            ) : (
              progress.map((project) => {
                const pct = project.total ? Math.round((project.done / project.total) * 100) : 0;
                return (
                  <div key={project.id} className="flex flex-col gap-1.5">
                    <div className="flex justify-between text-[13px]">
                      <span className="font-semibold">{project.name}</span>
                      <span className="text-muted">
                        {project.done} / {project.total} tamamlandı
                      </span>
                    </div>
                    <div className="h-2.5 bg-[var(--color-neutral-300)]">
                      <div
                        className="h-full bg-[var(--color-accent)]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {workloadProjectIds.length > 0 && (
            <>
              <h4 className="font-heading mt-4 text-lg font-extrabold">
                Kişi başı açık iş
                <span className="text-muted ml-2 text-xs font-normal">
                  {isAdmin ? "Tüm aktif projeler" : "Sahibi olduğunuz projeler"}
                </span>
              </h4>
              <Workload rows={workload} />
            </>
          )}
        </div>
        <div className="flex flex-col gap-3 px-0 py-6 min-[901px]:pl-8">
          <h4 className="font-heading text-lg font-extrabold">Son hareketler</h4>
          <ActivityFeed rows={activity} emptyText="Henüz aktivite yok." />
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, alert }: { label: string; value: number; alert?: boolean }) {
  return (
    <div className="flex flex-col gap-1 border-r border-[var(--color-divider)] px-6 py-6">
      <div className="text-[11px] tracking-[0.09em] text-[color-mix(in_srgb,var(--color-text)_55%,transparent)] uppercase">
        {label}
      </div>
      <div
        className={`font-heading text-[48px] leading-none font-extrabold tracking-tight ${
          alert ? "text-[var(--color-accent)]" : ""
        }`}
      >
        {value}
      </div>
    </div>
  );
}

/** Yatay bar: en yuklu kisi tam genislik, digerleri ona oranli. */
function Workload({ rows }: { rows: WorkloadRow[] }) {
  if (rows.length === 0) {
    return <p className="text-muted py-4 text-sm">Atanmış açık görev yok.</p>;
  }
  const max = Math.max(...rows.map((row) => row.open));

  return (
    <ul className="space-y-2">
      {rows.map((row) => (
        <li key={row.userId} className="flex items-center gap-3">
          <span className="w-32 shrink-0 truncate text-sm">{row.name}</span>
          <span className="h-5 flex-1 overflow-hidden bg-[var(--color-neutral-200)]">
            <span
              className="block h-full bg-[var(--color-text)]"
              style={{ width: `${Math.round((row.open / max) * 100)}%` }}
            />
          </span>
          <span className="text-muted w-24 shrink-0 text-right text-xs">
            {row.open} açık
            {row.overdue > 0 && (
              <span className="text-[var(--color-accent-700)]"> · {row.overdue} geç</span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}
