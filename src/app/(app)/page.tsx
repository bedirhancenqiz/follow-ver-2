import Link from "next/link";
import { requireUser } from "@/lib/dal";
import { isAdminRole } from "@/lib/roles";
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
  const isAdmin = isAdminRole(user.role);
  const now = new Date();

  const memberProjectIds = await loadMemberProjectIds(user.id);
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
    <div className="flex flex-col gap-6">
      <div>
        <OverviewTabs current="panel" isAdmin={isAdmin} />
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-border)] pb-5">
          <div>
            <div className="mb-1 text-[11px] font-bold tracking-[0.12em] text-[var(--color-primary)] uppercase">
              Genel bakış
            </div>
            <h1 className="font-heading text-3xl leading-tight font-extrabold tracking-tight min-[901px]:text-[34px]">
              Panel
            </h1>
          </div>
          <div className="text-right text-[13px] text-[var(--color-text-secondary)]">
            <div className="font-medium text-[var(--color-text)]">
              {formatFullDateWithWeekday(now)}
            </div>
            <div>{teamSize} aktif ekip üyesi</div>
          </div>
        </header>
      </div>

      {/* KPI Kartları — beyaz yüzey, dengeli kırmızı vurgu */}
      <div className="grid grid-cols-2 gap-4 min-[901px]:grid-cols-4">
        <Stat label="Açık görev" value={stats.open} tone="primary" />
        <Stat label="Bugün teslim" value={stats.dueToday} tone="warning" />
        <Stat
          label="Gecikmiş"
          value={stats.overdue}
          tone={stats.overdue > 0 ? "danger" : "neutral"}
        />
        <Stat label="Bu hafta biten" value={stats.doneThisWeek} tone="success" />
      </div>

      <div className="grid gap-6 min-[901px]:grid-cols-[1.45fr_1fr]">
        <div className="flex flex-col gap-6">
          <section className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
            <div className="mb-3 flex items-baseline justify-between border-b border-[var(--color-border)] pb-3">
              <h2 className="font-heading text-base font-extrabold">Bana atanan görevler</h2>
              <Link
                href="/tasks"
                className="text-xs font-semibold text-[var(--color-primary)] hover:underline"
              >
                Tümü →
              </Link>
            </div>
            <TaskMiniList tasks={highlights} emptyText="Size atanmış açık görev yok." />
          </section>

          <section className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
            <div className="mb-4 flex items-baseline justify-between border-b border-[var(--color-border)] pb-3">
              <h2 className="font-heading text-base font-extrabold">Proje ilerlemesi</h2>
              <Link
                href="/projects"
                className="text-xs font-semibold text-[var(--color-primary)] hover:underline"
              >
                Projeler →
              </Link>
            </div>
            <div className="flex flex-col gap-4">
              {progress.length === 0 ? (
                <p className="text-muted text-sm">Üyesi olduğunuz proje yok.</p>
              ) : (
                progress.map((project) => {
                  const pct = project.total ? Math.round((project.done / project.total) * 100) : 0;
                  return (
                    <div key={project.id} className="flex flex-col gap-1.5">
                      <div className="flex justify-between text-[13px]">
                        <span className="font-semibold">{project.name}</span>
                        <span className="text-muted text-xs">
                          {project.done} / {project.total} tamamlandı ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-[var(--color-neutral-100)]">
                        <div
                          className="h-full rounded-full bg-[var(--color-primary)] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {workloadProjectIds.length > 0 && (
            <section className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
              <div className="mb-4 flex items-baseline justify-between border-b border-[var(--color-border)] pb-3">
                <h2 className="font-heading text-base font-extrabold">Kişi başı açık iş</h2>
                <span className="text-muted text-xs">
                  {isAdmin ? "Tüm aktif projeler" : "Sahibi olduğunuz projeler"}
                </span>
              </div>
              <Workload rows={workload} />
            </section>
          )}
        </div>

        <section className="h-fit rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
          <div className="mb-3 border-b border-[var(--color-border)] pb-3">
            <h2 className="font-heading text-base font-extrabold">Son hareketler</h2>
          </div>
          <ActivityFeed rows={activity} emptyText="Henüz aktivite yok." />
        </section>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "primary" | "warning" | "danger" | "success" | "neutral";
}) {
  const accentBar =
    tone === "danger"
      ? "bg-[var(--color-error-solid)]"
      : tone === "primary"
        ? "bg-[var(--color-primary)]"
        : tone === "warning"
          ? "bg-[var(--color-warning-solid)]"
          : tone === "success"
            ? "bg-[var(--color-success-solid)]"
            : "bg-[var(--color-neutral-300)]";

  const valueCls =
    tone === "danger"
      ? "text-[var(--color-error-solid)]"
      : tone === "success"
        ? "text-[var(--color-success-text)]"
        : "text-[var(--color-text)]";

  return (
    <div className="relative overflow-hidden rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)]">
      <div className={`absolute top-0 right-0 left-0 h-1 ${accentBar}`} aria-hidden />
      <div className="text-[11px] font-bold tracking-[0.08em] text-[var(--color-text-secondary)] uppercase">
        {label}
      </div>
      <div
        className={`font-heading mt-2 text-4xl leading-none font-extrabold tracking-tight tabular-nums ${valueCls}`}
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
    <ul className="space-y-3">
      {rows.map((row) => (
        <li key={row.userId} className="flex items-center gap-3">
          <span className="w-32 shrink-0 truncate text-sm font-medium">{row.name}</span>
          <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--color-neutral-100)]">
            <span
              className="block h-full rounded-full bg-[var(--color-accent-400)]"
              style={{ width: `${Math.round((row.open / max) * 100)}%` }}
            />
          </span>
          <span className="text-muted w-24 shrink-0 text-right text-xs tabular-nums">
            {row.open} açık
            {row.overdue > 0 && (
              <span className="font-semibold text-[var(--color-error-text)]">
                {" "}
                · {row.overdue} geç
              </span>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}
