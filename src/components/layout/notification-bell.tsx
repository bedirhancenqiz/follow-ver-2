"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/ui/avatar";
import { formatDateTime } from "@/lib/format";
import { useNotificationSocket } from "@/hooks/use-notification-socket";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/server/actions/notifications";
import type { NotificationFeed } from "@/server/queries/notifications";

export function NotificationBell({
  feed,
  currentUserId,
}: {
  feed: NotificationFeed;
  currentUserId: string;
}) {
  const [open, setOpen] = useState(false);
  const [, startTransition] = useTransition();
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);

  useNotificationSocket(currentUserId);

  // Disari tiklayinca ve Esc ile kapanir.
  useEffect(() => {
    if (!open) return;
    const onClick = (event: MouseEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const markAll = () => {
    startTransition(async () => {
      await markAllNotificationsReadAction();
      router.refresh();
    });
  };

  const openItem = (id: string, link: string | null) => {
    setOpen(false);
    startTransition(async () => {
      await markNotificationReadAction(id);
      if (link) router.push(link);
      else router.refresh();
    });
  };

  return (
    <div className="relative" ref={box}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={feed.unread > 0 ? `Bildirimler (${feed.unread} okunmamış)` : "Bildirimler"}
        aria-expanded={open}
        className="relative flex h-8 w-8 items-center justify-center rounded-md text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-5 w-5"
          aria-hidden="true"
        >
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.7 21a2 2 0 0 1-3.4 0" />
        </svg>
        {feed.unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white">
            {feed.unread > 99 ? "99+" : feed.unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-20 mt-2 w-88 overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-lg">
          <div className="flex items-center justify-between border-b border-zinc-200 px-3 py-2">
            <span className="text-sm font-medium text-zinc-900">Bildirimler</span>
            {feed.unread > 0 && (
              <button
                type="button"
                onClick={markAll}
                className="text-xs text-zinc-600 hover:text-zinc-900 hover:underline"
              >
                Tümünü okundu işaretle
              </button>
            )}
          </div>

          {feed.items.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-zinc-500">Bildiriminiz yok.</p>
          ) : (
            <ul className="max-h-96 divide-y divide-zinc-100 overflow-y-auto">
              {feed.items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => openItem(item.id, item.link)}
                    className={`flex w-full gap-2.5 px-3 py-2.5 text-left hover:bg-zinc-50 ${
                      item.readAt ? "" : "bg-blue-50/60"
                    }`}
                  >
                    <Avatar
                      name={item.actor?.name ?? "Sistem"}
                      src={
                        item.actor?.avatarPath ? `/api/avatars/${item.actor.avatarPath}` : undefined
                      }
                      size={28}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm text-zinc-900">{item.title}</span>
                      {item.body && (
                        <span className="mt-0.5 block truncate text-xs text-zinc-600">
                          {item.body}
                        </span>
                      )}
                      <span className="mt-0.5 block text-xs text-zinc-400">
                        {formatDateTime(item.createdAt)}
                      </span>
                    </span>
                    {!item.readAt && (
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue-600" />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}

          <Link
            href="/notifications"
            onClick={() => setOpen(false)}
            className="block border-t border-zinc-200 px-3 py-2 text-center text-xs text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900"
          >
            Tümünü gör
          </Link>
        </div>
      )}
    </div>
  );
}
