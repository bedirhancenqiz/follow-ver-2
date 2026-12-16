"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Avatar } from "@/components/ui/avatar";
import { NotificationBell } from "@/components/layout/notification-bell";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { NewTaskProjectPicker } from "@/components/projects/new-task-project-picker";
import { ToastProvider } from "@/components/ui/toast";
import type { Theme } from "@/lib/theme-preference";
import type { NotificationFeed } from "@/server/queries/notifications";
import {
  CalendarIcon,
  PanelIcon,
  ProjectsIcon,
  TasksIcon,
  TeamIcon,
  UsersIcon,
} from "@/components/layout/nav-icons";

const SignOutIcon = () => (
  <svg
    aria-hidden="true"
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
  >
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <path d="M16 17l5-5-5-5M21 12H9" />
  </svg>
);

type NavItem = {
  href: string;
  label: string;
  icon: React.ReactNode;
  /** Bu yolla baslayan her sayfada etkin gorunur (orn. /projects/123 -> "Projeler"). */
  match: (pathname: string) => boolean;
};

const starts = (prefix: string) => (pathname: string) =>
  pathname === prefix || pathname.startsWith(prefix + "/");

/** "Genel bakış" Panel, Ekip ve Raporlar sayfalarını kapsar; aralarında OverviewTabs ile gezilir. */
const isOverview = (pathname: string) =>
  pathname === "/" || starts("/team")(pathname) || starts("/admin/reports")(pathname);

const MAIN_NAV: NavItem[] = [
  { href: "/", label: "Genel bakış", icon: <PanelIcon />, match: isOverview },
  { href: "/tasks", label: "Görevler", icon: <TasksIcon />, match: starts("/tasks") },
  { href: "/calendar", label: "Takvim", icon: <CalendarIcon />, match: starts("/calendar") },
  { href: "/projects", label: "Projeler", icon: <ProjectsIcon />, match: starts("/projects") },
];

const MailIcon = () => (
  <svg
    aria-hidden
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
  >
    <path d="M4 4h16v16H4z" />
    <path d="m4 7 8 6 8-6" />
  </svg>
);

function adminNav(isSuperAdmin: boolean): NavItem[] {
  const items: NavItem[] = [
    { href: "/admin/teams", label: "Birimler", icon: <TeamIcon />, match: starts("/admin/teams") },
    {
      href: "/admin/users",
      label: "Kullanıcılar",
      icon: <UsersIcon />,
      match: starts("/admin/users"),
    },
  ];
  if (isSuperAdmin) {
    items.push({
      href: "/admin/system/mail",
      label: "E-posta",
      icon: <MailIcon />,
      match: (pathname) => pathname.startsWith("/admin/system/mail"),
    });
  }
  return items;
}

export function AppShell({
  isAdmin,
  isSuperAdmin,
  userName,
  userRoleLabel,
  avatarUrl,
  theme,
  notificationFeed,
  currentUserId,
  openTaskCount,
  myProjects,
  children,
}: {
  isAdmin: boolean;
  isSuperAdmin: boolean;
  userName: string;
  userRoleLabel: string;
  avatarUrl: string | null;
  theme: Theme | null;
  notificationFeed: NotificationFeed;
  currentUserId: string;
  openTaskCount: number;
  myProjects: { id: string; key: string; name: string }[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const adminItems = isAdmin ? adminNav(isSuperAdmin) : [];
  const allItems = [...MAIN_NAV, ...adminItems];

  return (
    <ToastProvider>
      <div className="grid min-h-screen grid-cols-1 bg-[var(--color-bg)] text-[var(--color-text)] min-[901px]:grid-cols-[256px_1fr]">
        {/* ══ SOL MENÜ (masaüstü — koyu antrasit) ══ */}
        <aside className="sticky top-0 hidden h-screen flex-col gap-5 border-r border-[var(--color-sidebar-border)] bg-[var(--color-sidebar)] p-4 text-[var(--color-sidebar-text)] min-[901px]:flex">
          <div className="flex items-center justify-between gap-2 px-1">
            <Link href="/" className="flex items-center gap-2.5">
              <span
                aria-hidden
                className="font-heading flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary)] text-sm font-extrabold text-white shadow-sm"
              >
                F
              </span>
              <span className="flex flex-col leading-tight">
                <span className="font-heading text-lg font-extrabold tracking-tight text-white">
                  Follow
                </span>
                <span className="text-[10px] font-semibold tracking-[0.12em] text-[var(--color-accent-400)] uppercase">
                  İş takip sistemi
                </span>
              </span>
            </Link>
            <NotificationBell feed={notificationFeed} currentUserId={currentUserId} />
          </div>

          <NewTaskProjectPicker
            projects={myProjects}
            triggerClassName="font-heading inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--color-primary)] px-3.5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[var(--color-primary-hover)]"
          />

          <nav className="flex flex-col gap-1">
            <span className="px-3 pb-1 text-[10px] font-semibold tracking-[0.12em] text-[var(--color-sidebar-muted)] uppercase">
              Çalışma alanı
            </span>
            {MAIN_NAV.map((item) => {
              const active = item.match(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`font-heading flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                    active
                      ? "bg-[var(--color-primary)] text-white shadow-sm"
                      : "text-[var(--color-sidebar-muted)] hover:bg-[var(--color-sidebar-hover)] hover:text-white"
                  }`}
                >
                  {item.icon}
                  <span className="flex-1">{item.label}</span>
                  {item.href === "/tasks" && (
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${
                        active
                          ? "bg-white/20 text-white"
                          : "bg-white/8 text-[var(--color-sidebar-muted)]"
                      }`}
                    >
                      {openTaskCount}
                    </span>
                  )}
                </Link>
              );
            })}

            {adminItems.length > 0 && (
              <>
                <span className="mt-4 px-3 pb-1 text-[10px] font-semibold tracking-[0.12em] text-[var(--color-sidebar-muted)] uppercase">
                  Yönetim
                </span>
                {adminItems.map((item) => {
                  const active = item.match(pathname);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`font-heading flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                        active
                          ? "bg-[var(--color-primary)] text-white shadow-sm"
                          : "text-[var(--color-sidebar-muted)] hover:bg-[var(--color-sidebar-hover)] hover:text-white"
                      }`}
                    >
                      {item.icon}
                      <span className="flex-1">{item.label}</span>
                    </Link>
                  );
                })}
              </>
            )}
          </nav>

          <div className="mt-auto flex flex-col gap-3">
            <ThemeToggle
              initialTheme={theme}
              className="font-heading flex items-center justify-start gap-2 rounded-lg border border-[var(--color-sidebar-border)] bg-[var(--color-sidebar-hover)]/60 px-3 py-2 text-xs font-semibold text-[var(--color-sidebar-text)] transition-colors hover:bg-[var(--color-sidebar-hover)]"
            />
            <div className="h-px bg-[var(--color-sidebar-border)]" />
            <div className="flex items-center gap-2.5 px-1">
              <Link href="/profile" className="flex min-w-0 flex-1 items-center gap-2.5">
                <Avatar name={userName} src={avatarUrl} size={34} />
                <span className="flex min-w-0 flex-col leading-tight">
                  <span className="truncate text-[13px] font-semibold text-white">{userName}</span>
                  <span className="text-[11px] text-[var(--color-sidebar-muted)]">
                    {userRoleLabel}
                  </span>
                </span>
              </Link>
              <Link
                href="/logout"
                title="Çıkış"
                aria-label="Çıkış"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--color-sidebar-muted)] transition-colors hover:bg-[var(--color-sidebar-hover)] hover:text-[var(--color-accent-400)]"
              >
                <SignOutIcon />
              </Link>
            </div>
          </div>
        </aside>

        {/* ══ ÜST ŞERİT (mobil, ≤900px) ══ */}
        <div className="flex items-center gap-2 overflow-x-auto border-b border-[var(--color-sidebar-border)] bg-[var(--color-sidebar)] p-3 text-[var(--color-sidebar-text)] min-[901px]:hidden">
          {allItems.map((item) => {
            const active = item.match(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`font-heading shrink-0 rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                  active
                    ? "bg-[var(--color-primary)] text-white"
                    : "text-[var(--color-sidebar-muted)] hover:bg-[var(--color-sidebar-hover)] hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <NotificationBell feed={notificationFeed} currentUserId={currentUserId} />
            <ThemeToggle
              initialTheme={theme}
              className="rounded-lg border border-[var(--color-sidebar-border)] px-2.5 py-1.5 text-xs text-[var(--color-sidebar-text)] hover:bg-[var(--color-sidebar-hover)]"
            />
            <Link href="/profile" aria-label="Profil">
              <Avatar name={userName} src={avatarUrl} size={28} />
            </Link>
          </div>
        </div>

        <main className="min-w-0">{children}</main>
      </div>
    </ToastProvider>
  );
}
