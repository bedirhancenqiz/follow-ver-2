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
  const items = isAdmin ? [...MAIN_NAV, ...adminNav(isSuperAdmin)] : MAIN_NAV;

  return (
    <ToastProvider>
      <div className="grid min-h-screen grid-cols-1 bg-[var(--color-bg)] text-[var(--color-text)] min-[901px]:grid-cols-[248px_1fr]">
        {/* ══ SOL MENÜ (masaüstü) ══ */}
        <aside className="sticky top-0 hidden h-screen flex-col gap-6 border-r-2 border-[var(--color-divider)] p-4 min-[901px]:flex">
          <div className="flex items-start justify-between gap-2">
            <Link href="/" className="flex flex-col gap-0.5">
              <span className="font-heading text-xl font-extrabold tracking-tight">Follow</span>
              <span className="text-[11px] tracking-[0.1em] text-[var(--color-accent)] uppercase">
                İş takip sistemi
              </span>
            </Link>
            <NotificationBell feed={notificationFeed} currentUserId={currentUserId} />
          </div>

          <NewTaskProjectPicker
            projects={myProjects}
            triggerClassName="font-heading inline-flex items-center justify-start gap-2 bg-[var(--color-accent)] px-3.5 py-2 text-sm font-extrabold text-[var(--color-bg)] hover:bg-[var(--color-accent-600)]"
          />

          <nav className="flex flex-col">
            {items.map((item) => {
              const active = item.match(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`font-heading flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-extrabold transition-colors ${
                    active
                      ? "bg-[var(--color-accent)] text-[var(--color-bg)] shadow-[var(--shadow-sm)]"
                      : "hover:bg-[color-mix(in_srgb,var(--color-text)_7%,transparent)]"
                  }`}
                >
                  {item.icon}
                  <span className="flex-1">{item.label}</span>
                  {item.href === "/tasks" && (
                    <span className="text-[11px] font-normal opacity-70">{openTaskCount}</span>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="mt-auto flex flex-col gap-2">
            <ThemeToggle
              initialTheme={theme}
              className="font-heading flex items-center justify-start gap-2 border border-[var(--color-divider)] px-3 py-2 text-sm font-extrabold hover:bg-[color-mix(in_srgb,var(--color-text)_7%,transparent)]"
            />
            <div className="h-0.5 bg-[var(--color-divider)]" />
            <div className="flex items-center gap-2.5 pt-1">
              <Link href="/profile" className="flex min-w-0 flex-1 items-center gap-2.5">
                <Avatar name={userName} src={avatarUrl} size={34} />
                <span className="flex min-w-0 flex-col leading-tight">
                  <span className="truncate text-[13px] font-semibold">{userName}</span>
                  <span className="text-muted text-[11px]">{userRoleLabel}</span>
                </span>
              </Link>
              <Link
                href="/logout"
                title="Çıkış"
                aria-label="Çıkış"
                className="text-muted flex h-7 w-7 shrink-0 items-center justify-center hover:text-[var(--color-accent)]"
              >
                <SignOutIcon />
              </Link>
            </div>
          </div>
        </aside>

        {/* ══ ÜST ŞERİT (mobil, ≤900px) ══ */}
        <div className="flex items-center gap-2 overflow-x-auto border-b-2 border-[var(--color-divider)] p-3 min-[901px]:hidden">
          {items.map((item) => {
            const active = item.match(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`font-heading shrink-0 px-3 py-2 text-[13px] font-extrabold ${
                  active ? "bg-[var(--color-accent)] text-[var(--color-bg)]" : ""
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
              className="border border-[var(--color-divider)] px-2.5 py-1.5 text-xs"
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
