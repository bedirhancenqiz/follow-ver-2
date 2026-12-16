import Link from "next/link";
import type { TaskStatus } from "@/generated/prisma/client";
import { requireAdmin } from "@/lib/dal";
import { STATUS_LABELS, STATUS_ORDER } from "@/lib/labels";
import { formatShortDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { OverviewTabs } from "@/components/layout/overview-tabs";
import { TABLE_HEAD_ROW, TABLE_ROW, TABLE_TD, TABLE_TH } from "@/components/ui/page-header";
import { loadProjectReport, loadWeeklyCompletedCounts } from "@/server/queries/dashboard";

export const metadata = { title: "Raporlar — Follow" };

const statusColor = (status: TaskStatus): string =>
  status === "DONE"
    ? "var(--color-success-solid)"
    : status === "IN_PROGRESS"
      ? "var(--color-primary)"
      : status === "IN_REVIEW"
        ? "var(--color-warning-solid)"
        : status === "CANCELLED"
          ? "var(--color-neutral-300)"
          : "var(--color-neutral-500)";

export default async function ReportsPage() {
  await requireAdmin();
  const [rows, weekly] = await Promise.all([loadProjectReport(), loadWeeklyCompletedCounts(6)]);

  const totalTasks = rows.reduce((sum, row) => sum + row.total, 0);
  const statusTotals = STATUS_ORDER.reduce(
    (acc, status) => {
      acc[status] = rows.reduce((sum, row) => sum + row.byStatus[status], 0);
      return acc;
    },
    {} as Record<TaskStatus, number>,
  );
  const maxWeekly = Math.max(1, ...weekly.map((w) => w.count));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <OverviewTabs current="reports" isAdmin={true} />
        <header className="border-b border-[var(--color-border)] pb-5">
          <div className="mb-1 text-[11px] font-bold tracking-[0.12em] text-[var(--color-primary)] uppercase">
            Son 6 hafta
          </div>
          <h1 className="font-heading text-3xl leading-tight font-extrabold tracking-tight min-[901px]:text-[34px]">
            Raporlar
          </h1>
        </header>
      </div>

      <div className="grid gap-6 min-[901px]:grid-cols-2">
        <section className="flex flex-col gap-4 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)]">
          <h2 className="font-heading border-b border-[var(--color-border)] pb-3 text-base font-extrabold">
            Haftalık tamamlanan görev
          </h2>
          <div className="flex h-[200px] items-end gap-3 pt-2">
            {weekly.map((week, index) => (
              <div
                key={week.weekStart.getTime()}
                className="flex h-full flex-1 flex-col justify-end gap-1.5"
              >
                <span className="font-heading text-center text-xs font-extrabold tabular-nums">
                  {week.count}
                </span>
                <div
                  className="rounded-t-md transition-all"
                  style={{
                    background:
                      index === weekly.length - 1
                        ? "var(--color-primary)"
                        : "var(--color-accent-200)",
                    height: `${Math.max(4, Math.round((week.count / maxWeekly) * 100))}%`,
                  }}
                />
                <span className="text-muted text-center text-[11px]">
                  {formatShortDate(week.weekStart)}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-4 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-sm)]">
          <h2 className="font-heading border-b border-[var(--color-border)] pb-3 text-base font-extrabold">
            Durum dağılımı
          </h2>
          <div className="flex flex-col gap-3.5 pt-1">
            {STATUS_ORDER.map((status) => (
              <div key={status} className="grid grid-cols-[120px_1fr_44px] items-center gap-3">
                <span className="text-[13px] font-medium">{STATUS_LABELS[status]}</span>
                <div className="h-3 overflow-hidden rounded-full bg-[var(--color-neutral-100)]">
                  <div
                    style={{
                      background: statusColor(status),
                      width: `${totalTasks ? Math.round((statusTotals[status] / totalTasks) * 100) : 0}%`,
                    }}
                    className="h-full rounded-full"
                  />
                </div>
                <span className="text-right text-[13px] font-semibold tabular-nums">
                  {statusTotals[status]}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="overflow-hidden rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] shadow-[var(--shadow-sm)]">
        <div className="border-b border-[var(--color-border)] px-5 py-4">
          <h2 className="font-heading text-base font-extrabold">Proje bazında</h2>
        </div>
        {rows.length === 0 ? (
          <p className="text-muted py-10 text-center text-sm">Aktif proje yok.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table w-full min-w-3xl text-sm">
              <thead>
                <tr className={TABLE_HEAD_ROW}>
                  <th className={TABLE_TH}>Proje</th>
                  <th className={`w-[90px] ${TABLE_TH}`}>Kod</th>
                  <th className={`w-[100px] text-right ${TABLE_TH}`}>Toplam</th>
                  <th className={`w-[100px] text-right ${TABLE_TH}`}>Açık</th>
                  <th className={`w-[110px] text-right ${TABLE_TH}`}>Gecikmiş</th>
                  <th className={`w-[140px] text-right ${TABLE_TH}`}>Tamamlanma</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const done = row.byStatus.DONE;
                  const open = row.total - done - row.byStatus.CANCELLED;
                  return (
                    <tr key={row.id} className={TABLE_ROW}>
                      <td className={`${TABLE_TD} font-semibold`}>
                        <Link
                          href={`/projects/${row.id}`}
                          title={row.name}
                          className="hover:text-[var(--color-primary)]"
                        >
                          {row.name}
                        </Link>
                      </td>
                      <td className={`${TABLE_TD}`}>
                        <span className="rounded bg-[var(--color-primary-light)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--color-primary)]">
                          {row.key}
                        </span>
                      </td>
                      <td className={`${TABLE_TD} text-right tabular-nums`}>{row.total}</td>
                      <td className={`${TABLE_TD} text-right tabular-nums`}>{open}</td>
                      <td className={`${TABLE_TD} text-right tabular-nums`}>
                        {row.late > 0 ? (
                          <span className="font-semibold text-[var(--color-error-text)]">
                            {row.late}
                          </span>
                        ) : (
                          <span className="text-muted">{row.late}</span>
                        )}
                      </td>
                      <td className={`${TABLE_TD} text-right`}>
                        <Badge
                          tone={
                            row.completionRate >= 70
                              ? "green"
                              : row.completionRate >= 40
                                ? "amber"
                                : "zinc"
                          }
                        >
                          {row.completionRate}%
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
