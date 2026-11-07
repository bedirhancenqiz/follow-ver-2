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
    return <p className="text-muted py-6 text-center text-sm">{emptyText}</p>;
  }

  return (
    <ul className="flex flex-col">
      {rows.map((row) => {
        const detail = activityDetail(row.action, row.meta);
        const base = taskLinkBase ?? (row.project ? `/projects/${row.project.id}` : null);
        const ref = row.task
          ? `${row.project ? `${row.project.key}-` : "#"}${row.task.number}`
          : null;

        return (
          <li
            key={row.id}
            className="grid grid-cols-[28px_1fr] gap-2.5 border-b border-[var(--color-divider)] py-3 last:border-b-0"
          >
            <Avatar
              name={row.actor.name}
              src={avatarUrl(row.actor.avatarPath)}
              size={28}
              variant="soft"
            />
            <div className="min-w-0 text-[13px] leading-snug">
              <span className="font-semibold">{row.actor.name}</span>{" "}
              <span>{ACTIVITY_ACTION_LABELS[row.action]}</span>
              {row.task && ref && base && (
                <>
                  {" · "}
                  <Link
                    href={`${base}/tasks/${row.task.id}`}
                    className="underline underline-offset-2"
                  >
                    {ref}
                  </Link>
                </>
              )}
              {detail && <div className="text-muted mt-0.5 text-xs">{detail}</div>}
              <div className="text-muted mt-0.5 text-[11px]">{formatDateTime(row.createdAt)}</div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
