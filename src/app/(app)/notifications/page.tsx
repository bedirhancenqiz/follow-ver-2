import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/dal";
import { formatDateTime } from "@/lib/format";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { avatarUrl } from "@/lib/uploads";
import { markAllNotificationsReadAction } from "@/server/actions/notifications";

export const metadata = { title: "Bildirimler" };

const PAGE_SIZE = 200;

export default async function NotificationsPage() {
  const user = await requireUser();
  const items = await prisma.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: PAGE_SIZE,
    select: {
      id: true,
      title: true,
      body: true,
      link: true,
      createdAt: true,
      readAt: true,
      actor: { select: { name: true, avatarPath: true } },
    },
  });
  const unread = items.filter((item) => !item.readAt).length;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <PageHeader
        kicker={unread > 0 ? `${unread} okunmamış` : "Bildirim merkezi"}
        title="Bildirimler"
        actions={
          <div className="flex items-center gap-3">
            <Link
              href="/settings/notifications"
              className="text-sm font-semibold text-[var(--color-primary)] hover:underline"
            >
              Tercihler
            </Link>
            {unread > 0 && (
              <form action={markAllNotificationsReadAction}>
                <Button type="submit" variant="secondary" size="sm">
                  Tümünü okundu işaretle
                </Button>
              </form>
            )}
          </div>
        }
      />

      {items.length === 0 ? (
        <p className="text-muted rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] py-16 text-center text-sm">
          Henüz bildiriminiz yok.
        </p>
      ) : (
        <ul className="flex flex-col overflow-hidden rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] shadow-[var(--shadow-sm)]">
          {items.map((item) => {
            const row = (
              <span className="flex gap-3 border-b border-[var(--color-border)] px-4 py-3.5 last:border-b-0">
                <Avatar
                  name={item.actor?.name ?? "Sistem"}
                  src={avatarUrl(item.actor?.avatarPath)}
                  size={34}
                  variant="soft"
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{item.title}</span>
                  {item.body && (
                    <span className="text-muted mt-0.5 block text-xs">{item.body}</span>
                  )}
                  <span className="text-muted mt-0.5 block text-xs">
                    {formatDateTime(item.createdAt)}
                  </span>
                </span>
                {!item.readAt && (
                  <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[var(--color-accent)]" />
                )}
              </span>
            );
            return (
              <li key={item.id} className={item.readAt ? "" : "bg-[var(--color-accent-50)]"}>
                {item.link ? (
                  <Link
                    href={item.link}
                    className="block transition-colors hover:bg-[var(--color-neutral-100)]"
                  >
                    {row}
                  </Link>
                ) : (
                  row
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
