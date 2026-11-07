import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/dal";
import { formatDateTime } from "@/lib/format";
import { Avatar } from "@/components/ui/avatar";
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
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold text-zinc-900">Bildirimler</h1>
        <div className="flex items-center gap-3">
          <Link
            href="/settings/notifications"
            className="text-sm text-zinc-600 hover:text-zinc-900"
          >
            Tercihler
          </Link>
          {unread > 0 && (
            <form action={markAllNotificationsReadAction}>
              <button
                type="submit"
                className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm text-zinc-700 hover:bg-zinc-100"
              >
                Tümünü okundu işaretle
              </button>
            </form>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <p className="rounded-lg border border-zinc-200 bg-white px-4 py-10 text-center text-sm text-zinc-500">
          Henüz bildiriminiz yok.
        </p>
      ) : (
        <ul className="divide-y divide-zinc-100 overflow-hidden rounded-lg border border-zinc-200 bg-white">
          {items.map((item) => {
            const row = (
              <span className="flex gap-3 px-4 py-3">
                <Avatar
                  name={item.actor?.name ?? "Sistem"}
                  src={avatarUrl(item.actor?.avatarPath)}
                  size={32}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm text-zinc-900">{item.title}</span>
                  {item.body && (
                    <span className="mt-0.5 block text-xs text-zinc-600">{item.body}</span>
                  )}
                  <span className="mt-0.5 block text-xs text-zinc-400">
                    {formatDateTime(item.createdAt)}
                  </span>
                </span>
                {!item.readAt && (
                  <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-blue-600" />
                )}
              </span>
            );
            return (
              <li key={item.id} className={item.readAt ? "" : "bg-blue-50/60"}>
                {item.link ? (
                  <Link href={item.link} className="block hover:bg-zinc-50">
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
