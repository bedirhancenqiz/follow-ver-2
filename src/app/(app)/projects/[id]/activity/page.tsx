import type { Metadata } from "next";
import Link from "next/link";
import type { ActivityAction } from "@/generated/prisma/client";
import { requireProjectMember } from "@/lib/dal";
import { ACTIVITY_ACTION_LABELS, ACTIVITY_ACTION_ORDER } from "@/lib/activity";
import { loadProjectActivity, PROJECT_ACTIVITY_LIMIT } from "@/server/queries/activity";
import { loadProjectMemberOptions } from "@/server/queries/projects";
import { unreadCountForProject } from "@/server/queries/chat";
import { ProjectHeader } from "@/components/projects/project-header";
import { ActivityFeed } from "@/components/projects/activity-feed";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const { project } = await requireProjectMember(id);
  return { title: `${project.name} — Aktivite — Follow` };
}

/** Bilinmeyen deger filtreye sokulmaz; URL elle degistirilse de sorgu bozulmaz. */
function parseAction(value: string | undefined): ActivityAction | undefined {
  return value && ACTIVITY_ACTION_ORDER.includes(value as ActivityAction)
    ? (value as ActivityAction)
    : undefined;
}

export default async function ProjectActivityPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ actor?: string; action?: string }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const access = await requireProjectMember(id);

  const action = parseAction(query.action);
  const [members, rows, unreadMessages] = await Promise.all([
    loadProjectMemberOptions(id),
    loadProjectActivity(id, { actorId: query.actor || undefined, action }),
    unreadCountForProject(access.user.id, id),
  ]);

  const filtered = Boolean(query.actor || action);

  return (
    <div className="space-y-4">
      <ProjectHeader
        project={access.project}
        isOwner={access.isOwner}
        active="activity"
        unreadMessages={unreadMessages}
      />

      <div className="flex flex-col">
        <form
          method="get"
          className="mb-4 flex flex-wrap items-end gap-3 border-b-2 border-[var(--color-divider)] pb-4"
        >
          <label className="text-sm">
            <span className="text-muted mb-1 block text-xs">Kişi</span>
            <Select name="actor" defaultValue={query.actor ?? ""} className="w-auto">
              <option value="">Herkes</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name}
                </option>
              ))}
            </Select>
          </label>

          <label className="text-sm">
            <span className="text-muted mb-1 block text-xs">Tip</span>
            <Select name="action" defaultValue={action ?? ""} className="w-auto">
              <option value="">Tümü</option>
              {ACTIVITY_ACTION_ORDER.map((value) => (
                <option key={value} value={value}>
                  {ACTIVITY_ACTION_LABELS[value]}
                </option>
              ))}
            </Select>
          </label>

          <Button type="submit">Filtrele</Button>
          {filtered && (
            <Link
              href={`/projects/${id}/activity`}
              className="text-muted py-2 text-sm hover:text-[var(--color-accent)] hover:underline"
            >
              Temizle
            </Link>
          )}
        </form>

        <ActivityFeed
          rows={rows.map((row) => ({
            ...row,
            project: { id: access.project.id, key: access.project.key },
          }))}
          emptyText={filtered ? "Bu filtreye uyan kayıt yok." : "Bu projede henüz aktivite yok."}
        />

        {rows.length === PROJECT_ACTIVITY_LIMIT && (
          <p className="text-muted mt-3 border-t border-[var(--color-divider)] pt-3 text-xs">
            En yeni {PROJECT_ACTIVITY_LIMIT} kayıt gösteriliyor.
          </p>
        )}
      </div>
    </div>
  );
}
