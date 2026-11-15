import Link from "next/link";
import type { TaskStatus } from "@/generated/prisma/client";
import { requireAdmin } from "@/lib/dal";
import { STATUS_LABELS, STATUS_ORDER } from "@/lib/labels";
import { formatShortDate } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { OverviewTabs } from "@/components/layout/overview-tabs";
import { loadProjectReport, loadWeeklyCompletedCounts } from "@/server/queries/dashboard";

export const metadata = { title: "Raporlar — Follow" };

const statusColor = (status: TaskStatus): string =>
  status === "DONE"
    ? "var(--color-neutral-400)"
    : status === "IN_PROGRESS"
      ? "var(--color-accent)"
      : status === "IN_REVIEW"
        ? "var(--color-accent-300)"
        : "var(--color-neutral-600)";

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
    <div className="flex flex-col">
      <OverviewTabs current="reports" isAdmin={true} />
      <header className="border-b-2 border-[var(--color-divider)] pb-4">
        <div className="text-[11px] tracking-[0.1em] text-[var(--color-accent)] uppercase">
          Son 6 hafta
        </div>
        <h1 className="font-heading text-[40px] leading-none font-extrabold">Raporlar</h1>
      </header>

      <div className="grid gap-0 border-b-2 border-[var(--color-divider)] min-[901px]:grid-cols-2">
        <div className="flex flex-col gap-4 py-6 min-[901px]:border-r-2 min-[901px]:border-[var(--color-divider)] min-[901px]:pr-8">
          <h4 className="font-heading text-lg font-extrabold">Haftalık tamamlanan görev</h4>
          <div className="flex h-[200px] items-end gap-3">
            {weekly.map((week, index) => (
              <div
                key={week.weekStart.getTime()}
                className="flex h-full flex-1 flex-col justify-end gap-1.5"
              >
                <span className="font-heading text-center text-xs font-extrabold">
                  {week.count}
                </span>
                <div
                  style={{
                    background:
                      index === weekly.length - 1
                        ? "var(--color-accent)"
                        : "var(--color-neutral-500)",
                    height: `${Math.round((week.count / maxWeekly) * 100)}%`,
                  }}
                />
                <span className="text-muted text-center text-[11px]">
                  {formatShortDate(week.weekStart)}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-4 py-6 min-[901px]:pl-8">
          <h4 className="font-heading text-lg font-extrabold">Durum dağılımı</h4>
          <div className="flex flex-col gap-3">
            {STATUS_ORDER.map((status) => (
              <div key={status} className="grid grid-cols-[120px_1fr_44px] items-center gap-3">
                <span className="text-[13px]">{STATUS_LABELS[status]}</span>
                <div className="h-4 bg-[var(--color-neutral-200)]">
                  <div
                    style={{
                      background: statusColor(status),
                      width: `${totalTasks ? Math.round((statusTotals[status] / totalTasks) * 100) : 0}%`,
                    }}
                    className="h-full"
                  />
                </div>
                <span className="text-right text-[13px] font-semibold">{statusTotals[status]}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="py-6">
        <h4 className="font-heading mb-3 text-lg font-extrabold">Proje bazında</h4>
        {rows.length === 0 ? (
          <p className="text-muted py-10 text-center text-sm">Aktif proje yok.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table w-full min-w-3xl text-sm">
              <thead>
                <tr className="border-b-2 border-[var(--color-divider)] text-left text-[11px] tracking-[0.08em] uppercase">
                  <th className="px-2 py-2 font-normal">Proje</th>
                  <th className="w-[90px] px-2 py-2 font-normal">Kod</th>
                  <th className="w-[100px] px-2 py-2 text-right font-normal">Toplam</th>
                  <th className="w-[100px] px-2 py-2 text-right font-normal">Açık</th>
                  <th className="w-[110px] px-2 py-2 text-right font-normal">Gecikmiş</th>
                  <th className="w-[140px] px-2 py-2 text-right font-normal">Tamamlanma</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const done = row.byStatus.DONE;
                  const open = row.total - done - row.byStatus.CANCELLED;
                  return (
                    <tr key={row.id} className="border-b border-[var(--color-divider)]">
                      <td className="px-2 py-2.5 font-semibold">
                        <Link href={`/projects/${row.id}`} title={row.name}>
                          {row.name}
                        </Link>
                      </td>
                      <td className="text-muted px-2 py-2.5 text-xs tracking-wide">{row.key}</td>
                      <td className="px-2 py-2.5 text-right tabular-nums">{row.total}</td>
                      <td className="px-2 py-2.5 text-right tabular-nums">{open}</td>
                      <td className="px-2 py-2.5 text-right tabular-nums">
                        {row.late > 0 ? (
                          <span className="text-[var(--color-accent-700)]">{row.late}</span>
                        ) : (
                          <span className="text-muted">{row.late}</span>
                        )}
                      </td>
                      <td className="px-2 py-2.5 text-right">
                        <Badge tone={row.completionRate >= 50 ? "amber" : "zinc"}>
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
      </div>
    </div>
  );
}
