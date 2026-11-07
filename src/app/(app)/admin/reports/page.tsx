import Link from "next/link";
import type { TaskStatus } from "@/generated/prisma/client";
import { requireAdmin } from "@/lib/dal";
import { STATUS_LABELS } from "@/lib/labels";
import { loadProjectReport } from "@/server/queries/dashboard";

export const metadata = { title: "Raporlar — Follow" };

const COLUMNS: TaskStatus[] = ["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE", "CANCELLED"];

const BAR_TONES: Record<TaskStatus, string> = {
  TODO: "bg-zinc-400",
  IN_PROGRESS: "bg-blue-500",
  IN_REVIEW: "bg-amber-500",
  DONE: "bg-green-600",
  CANCELLED: "bg-red-400",
};

export default async function ReportsPage() {
  await requireAdmin();
  const rows = await loadProjectReport();

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-zinc-900">Raporlar</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Aktif projelerde durum dağılımı ve tamamlanma oranı. Oran hesabında iptal edilen görevler
          sayılmaz.
        </p>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-lg border border-zinc-200 bg-white px-4 py-10 text-center text-sm text-zinc-500">
          Aktif proje yok.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
          <table className="w-full min-w-3xl text-sm">
            <thead>
              <tr className="border-b border-zinc-200 text-left text-xs text-zinc-500">
                <th className="px-4 py-2 font-medium">Proje</th>
                <th className="px-4 py-2 font-medium">Dağılım</th>
                {COLUMNS.map((status) => (
                  <th key={status} className="px-2 py-2 text-right font-medium whitespace-nowrap">
                    {STATUS_LABELS[status]}
                  </th>
                ))}
                <th className="px-4 py-2 text-right font-medium">Toplam</th>
                <th className="px-4 py-2 text-right font-medium">Tamamlanma</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="px-4 py-2.5">
                    <Link
                      href={`/projects/${row.id}`}
                      className="text-zinc-900 hover:underline"
                      title={row.name}
                    >
                      <span className="font-mono text-xs text-zinc-500">{row.key}</span> {row.name}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5">
                    <StatusBar
                      byStatus={row.byStatus}
                      total={row.total}
                      // Gorev yoksa cubuk yerine tire gosterilir.
                    />
                  </td>
                  {COLUMNS.map((status) => (
                    <td key={status} className="px-2 py-2.5 text-right text-zinc-700 tabular-nums">
                      {row.byStatus[status] || <span className="text-zinc-300">0</span>}
                    </td>
                  ))}
                  <td className="px-4 py-2.5 text-right font-medium text-zinc-900 tabular-nums">
                    {row.total}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">
                    <span
                      className={
                        row.completionRate >= 80
                          ? "font-medium text-green-700"
                          : row.completionRate >= 40
                            ? "text-zinc-700"
                            : "text-zinc-500"
                      }
                    >
                      %{row.completionRate}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/** Tek satirda yigilmis durum dagilimi. */
function StatusBar({ byStatus, total }: { byStatus: Record<TaskStatus, number>; total: number }) {
  if (total === 0) return <span className="text-zinc-300">—</span>;

  return (
    <span className="flex h-2.5 w-40 overflow-hidden rounded-full bg-zinc-100">
      {COLUMNS.map((status) => {
        const count = byStatus[status];
        if (count === 0) return null;
        return (
          <span
            key={status}
            className={BAR_TONES[status]}
            style={{ width: `${(count / total) * 100}%` }}
            title={`${STATUS_LABELS[status]}: ${count}`}
          />
        );
      })}
    </span>
  );
}
