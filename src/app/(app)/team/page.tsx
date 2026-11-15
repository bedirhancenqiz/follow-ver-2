import type { Metadata } from "next";
import { requireUser } from "@/lib/dal";
import { avatarUrl } from "@/lib/uploads";
import { prisma } from "@/lib/prisma";
import { loadMemberProjectIds } from "@/server/queries/dashboard";
import { loadTeamWorkload } from "@/server/queries/team";
import { Avatar } from "@/components/ui/avatar";
import { OverviewTabs } from "@/components/layout/overview-tabs";

export const metadata: Metadata = { title: "Ekip — Follow" };

/** SPEC.md §5.5 §8: kisi basi aktif gorev kapasitesi — su an sabit bir ayar. */
const CAPACITY = 6;

export default async function TeamPage() {
  const user = await requireUser();
  const isAdmin = user.role === "ADMIN";

  const projectIds = isAdmin
    ? (await prisma.project.findMany({ where: { isArchived: false }, select: { id: true } })).map(
        (p) => p.id,
      )
    : await loadMemberProjectIds(user.id);

  const rows = await loadTeamWorkload(projectIds);

  return (
    <div className="flex flex-col">
      <OverviewTabs current="team" isAdmin={isAdmin} />
      <header className="border-b-2 border-[var(--color-divider)] pb-4">
        <div className="text-[11px] tracking-[0.1em] text-[var(--color-accent)] uppercase">
          Yük dağılımı
        </div>
        <h1 className="font-heading text-[40px] leading-none font-extrabold">Ekip</h1>
      </header>

      {rows.length === 0 ? (
        <p className="text-muted py-16 text-center text-sm">Üyesi olduğunuz proje yok.</p>
      ) : (
        <div className="flex flex-col">
          {rows.map((row) => {
            const active = row.todo + row.inProgress + row.inReview;
            const total = Math.max(1, active + row.done);
            const load = Math.min(100, Math.round((active / CAPACITY) * 100));
            const segs: [number, string][] = [
              [row.inProgress, "var(--color-accent)"],
              [row.inReview, "var(--color-accent-300)"],
              [row.todo, "var(--color-neutral-500)"],
              [row.done, "var(--color-neutral-300)"],
            ];
            return (
              <div
                key={row.id}
                className="grid grid-cols-[minmax(0,240px)_minmax(0,1fr)_auto] items-center gap-6 border-b border-[var(--color-divider)] py-4"
              >
                <div className="flex items-center gap-3">
                  <Avatar name={row.name} src={avatarUrl(row.avatarPath)} size={40} />
                  <div className="flex flex-col leading-tight">
                    <span className="text-sm font-semibold">{row.name}</span>
                    <span className="text-muted text-[11px]">{row.roleLabel}</span>
                  </div>
                </div>
                <div className="flex min-w-0 flex-col gap-1.5">
                  <div className="flex h-3.5 bg-[var(--color-neutral-200)]">
                    {segs.map(([value, color], index) => (
                      <div
                        key={index}
                        style={{
                          background: color,
                          width: `${Math.round((value / total) * 100)}%`,
                        }}
                      />
                    ))}
                  </div>
                  <div className="text-muted flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
                    <span>Yapılacak {row.todo}</span>
                    <span>Devam {row.inProgress}</span>
                    <span>İncelemede {row.inReview}</span>
                    <span>Tamamlanan {row.done}</span>
                  </div>
                </div>
                <div className="text-right">
                  <div
                    className={`font-heading text-[26px] leading-none font-extrabold ${
                      load > 75 ? "text-[var(--color-accent)]" : ""
                    }`}
                  >
                    {load}%
                  </div>
                  <div className="text-muted text-[11px] whitespace-nowrap">kapasite</div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
