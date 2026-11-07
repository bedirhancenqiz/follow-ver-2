import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/dal";
import { formatDateTime } from "@/lib/format";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { avatarUrl } from "@/lib/uploads";
import { markAllNotificationsReadAction } from "@/server/actions/notifications";

export const metadata = { title: "Bildirimler" };

/** Zil menusu son 20 kaydi gosterir; bu sayfa gecmisin tamamini (en yeni 200) listeler. */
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
    <div className="mx-auto max-w-3xl">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b-2 border-[var(--color-divider)] pb-4">
        <h1 className="font-heading text-[32px] leading-none font-extrabold">Bildirimler</h1>
        <div className="flex items-center gap-3">
          <Link
            href="/settings/notifications"
            className="text-sm text-[var(--color-accent)] hover:underline"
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
      </header>

      {items.length === 0 ? (
        <p className="text-muted py-16 text-center text-sm">Henüz bildiriminiz yok.</p>
      ) : (
        <ul className="flex flex-col">
          {items.map((item) => {
            const row = (
              <span className="flex gap-3 border-b border-[var(--color-divider)] px-1 py-3">
                <Avatar
                  name={item.actor?.name ?? "Sistem"}
                  src={avatarUrl(item.actor?.avatarPath)}
                  size={32}
                  variant="soft"
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{item.title}</span>
                  {item.body && (
                    <span className="text-muted mt-0.5 block text-xs">{item.body}</span>
                  )}
                  <span className="text-muted mt-0.5 block text-xs">
                    {formatDateTime(item.createdAt)}
                  </span>
                </span>
                {!item.readAt && (
                  <span className="mt-2 h-2 w-2 shrink-0 bg-[var(--color-accent)]" />
                )}
              </span>
            );
            return (
              <li key={item.id} className={item.readAt ? "" : "bg-[var(--color-accent-100)]"}>
                {item.link ? (
                  <Link
                    href={item.link}
                    className="block hover:bg-[color-mix(in_srgb,var(--color-text)_4%,transparent)]"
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
