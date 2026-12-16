import { cookies } from "next/headers";
import { requireUser } from "@/lib/dal";
import { isAdminRole, isSuperAdminRole, roleLabel } from "@/lib/roles";
import { avatarUrl } from "@/lib/uploads";
import { AppShell } from "@/components/layout/app-shell";
import { parseTheme, THEME_COOKIE } from "@/lib/theme-preference";
import { countOpenTasksForMember } from "@/server/queries/dashboard";
import { getNotificationFeed } from "@/server/queries/notifications";
import { loadMemberProjectsBasic } from "@/server/queries/projects";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [feed, openTaskCount, theme, myProjects] = await Promise.all([
    getNotificationFeed(),
    countOpenTasksForMember(user.id),
    parseTheme((await cookies()).get(THEME_COOKIE)?.value),
    loadMemberProjectsBasic(user.id),
  ]);

  return (
    <AppShell
      isAdmin={isAdminRole(user.role)}
      isSuperAdmin={isSuperAdminRole(user.role)}
      userName={user.name}
      userRoleLabel={roleLabel(user.role)}
      avatarUrl={avatarUrl(user.avatarPath) ?? null}
      theme={theme}
      notificationFeed={feed}
      currentUserId={user.id}
      openTaskCount={openTaskCount}
      myProjects={myProjects}
    >
      <div className="mx-auto max-w-6xl px-6 py-8 min-[901px]:px-8">{children}</div>
    </AppShell>
  );
}
