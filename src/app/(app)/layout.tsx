import Link from "next/link";
import { requireUser } from "@/lib/dal";
import { signOut } from "@/lib/auth";
import { avatarUrl } from "@/lib/uploads";
import { Avatar } from "@/components/ui/avatar";
import { NotificationBell } from "@/components/layout/notification-bell";
import { getNotificationFeed } from "@/server/queries/notifications";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const feed = await getNotificationFeed();

  return (
    <div className="min-h-screen bg-zinc-50">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <nav className="flex items-center gap-5">
            <Link href="/" className="text-lg font-semibold text-zinc-900">
              Follow
            </Link>
            <Link href="/projects" className="text-sm text-zinc-600 hover:text-zinc-900">
              Projeler
            </Link>
            {user.role === "ADMIN" && (
              <>
                <Link href="/admin/users" className="text-sm text-zinc-600 hover:text-zinc-900">
                  Kullanıcılar
                </Link>
                <Link href="/admin/reports" className="text-sm text-zinc-600 hover:text-zinc-900">
                  Raporlar
                </Link>
              </>
            )}
          </nav>
          <div className="flex items-center gap-4 text-sm">
            <NotificationBell feed={feed} currentUserId={user.id} />
            <Link
              href="/profile"
              className="flex items-center gap-2 text-zinc-600 hover:text-zinc-900"
            >
              <Avatar name={user.name} src={avatarUrl(user.avatarPath)} size={28} />
              {user.name}
              {user.role === "ADMIN" && (
                <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs text-zinc-700">
                  Yönetici
                </span>
              )}
            </Link>
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/login" });
              }}
            >
              <button
                type="submit"
                className="rounded-md border border-zinc-300 px-3 py-1.5 text-zinc-700 hover:bg-zinc-100"
              >
                Çıkış
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
