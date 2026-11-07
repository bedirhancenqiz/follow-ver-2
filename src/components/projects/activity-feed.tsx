import Link from "next/link";
import { ACTIVITY_ACTION_LABELS, activityDetail } from "@/lib/activity";
import { formatDateTime } from "@/lib/format";
import { avatarUrl } from "@/lib/uploads";
import { Avatar } from "@/components/ui/avatar";
import type { ActivityRow } from "@/server/queries/activity";

type FeedRow = ActivityRow & { project?: { id: string; key: string } | null };

/**
 * Aktivite listesi. `taskLinkBase` verilirse gorev referansi baglantiya donusur
 * (gorev detayindaki zaman cizelgesinde kendi gorevine link gerekmez).
 */
export function ActivityFeed({
  rows,
  taskLinkBase,
  emptyText = "Henüz aktivite yok.",
}: {
  rows: FeedRow[];
  taskLinkBase?: string;
  emptyText?: string;
}) {
  if (rows.length === 0) {
    return <p className="py-6 text-center text-sm text-zinc-500">{emptyText}</p>;
  }

  return (
    <ul className="divide-y divide-zinc-100">
      {rows.map((row) => {
        const detail = activityDetail(row.action, row.meta);
        const base = taskLinkBase ?? (row.project ? `/projects/${row.project.id}` : null);
        const ref = row.task
          ? `${row.project ? `${row.project.key}-` : "#"}${row.task.number}`
          : null;

        return (
          <li key={row.id} className="flex gap-2.5 py-2.5">
            <Avatar name={row.actor.name} src={avatarUrl(row.actor.avatarPath)} size={26} />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-zinc-900">
                <span className="font-medium">{row.actor.name}</span>{" "}
                <span className="text-zinc-600">{ACTIVITY_ACTION_LABELS[row.action]}</span>
                {row.task && ref && base && (
                  <>
                    {" · "}
                    <Link
                      href={`${base}/tasks/${row.task.id}`}
                      className="text-zinc-700 underline underline-offset-2 hover:text-zinc-900"
                    >
                      {ref}
                    </Link>
                  </>
                )}
              </p>
              {detail && <p className="mt-0.5 text-xs text-zinc-600">{detail}</p>}
              <p className="mt-0.5 text-xs text-zinc-400">{formatDateTime(row.createdAt)}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
