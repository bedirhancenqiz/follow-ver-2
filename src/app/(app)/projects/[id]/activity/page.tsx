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

      <div className="rounded-xl border border-zinc-200 bg-white p-5">
        <form
          method="get"
          className="mb-4 flex flex-wrap items-end gap-3 border-b border-zinc-100 pb-4"
        >
          <label className="text-sm">
            <span className="mb-1 block text-xs text-zinc-500">Kişi</span>
            <select
              name="actor"
              defaultValue={query.actor ?? ""}
              className="rounded-md border border-zinc-300 px-2 py-1.5 text-sm"
            >
              <option value="">Herkes</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name}
                </option>
              ))}
            </select>
          </label>

          <label className="text-sm">
            <span className="mb-1 block text-xs text-zinc-500">Tip</span>
            <select
              name="action"
              defaultValue={action ?? ""}
              className="rounded-md border border-zinc-300 px-2 py-1.5 text-sm"
            >
              <option value="">Tümü</option>
              {ACTIVITY_ACTION_ORDER.map((value) => (
                <option key={value} value={value}>
                  {ACTIVITY_ACTION_LABELS[value]}
                </option>
              ))}
            </select>
          </label>

          <button
            type="submit"
            className="rounded-md bg-zinc-900 px-3 py-1.5 text-sm text-white hover:bg-zinc-800"
          >
            Filtrele
          </button>
          {filtered && (
            <Link
              href={`/projects/${id}/activity`}
              className="text-sm text-zinc-600 hover:text-zinc-900 hover:underline"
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
          <p className="mt-3 border-t border-zinc-100 pt-3 text-xs text-zinc-500">
            En yeni {PROJECT_ACTIVITY_LIMIT} kayıt gösteriliyor.
          </p>
        )}
      </div>
    </div>
  );
}
