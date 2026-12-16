import type { Metadata } from "next";
import { requireUser } from "@/lib/dal";
import { isAdminRole } from "@/lib/roles";
import { avatarUrl } from "@/lib/uploads";
import { prisma } from "@/lib/prisma";
import { loadMemberProjectIds } from "@/server/queries/dashboard";
import { loadTeamWorkload } from "@/server/queries/team";
import { Avatar } from "@/components/ui/avatar";
import { OverviewTabs } from "@/components/layout/overview-tabs";

export const metadata: Metadata = { title: "Ekip — Follow" };

const CAPACITY = 6;

export default async function TeamPage() {
  const user = await requireUser();
  const isAdmin = isAdminRole(user.role);

  const projectIds = isAdmin
    ? (await prisma.project.findMany({ where: { isArchived: false }, select: { id: true } })).map(
        (p) => p.id,
      )
    : await loadMemberProjectIds(user.id);

  const rows = await loadTeamWorkload(projectIds);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <OverviewTabs current="team" isAdmin={isAdmin} />
        <header className="border-b border-[var(--color-border)] pb-5">
          <div className="mb-1 text-[11px] font-bold tracking-[0.12em] text-[var(--color-primary)] uppercase">
            Yük dağılımı
          </div>
          <h1 className="font-heading text-3xl leading-tight font-extrabold tracking-tight min-[901px]:text-[34px]">
            Ekip
          </h1>
        </header>
      </div>

      {rows.length === 0 ? (
        <p className="text-muted rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] py-16 text-center text-sm">
          Üyesi olduğunuz proje yok.
        </p>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] shadow-[var(--shadow-sm)]">
          {rows.map((row) => {
            const active = row.todo + row.inProgress + row.inReview;
            const total = Math.max(1, active + row.done);
            const load = Math.min(100, Math.round((active / CAPACITY) * 100));
            const segs: [number, string][] = [
              [row.inProgress, "var(--color-primary)"],
              [row.inReview, "var(--color-warning-solid)"],
              [row.todo, "var(--color-neutral-400)"],
              [row.done, "var(--color-success-solid)"],
            ];
            return (
              <div
                key={row.id}
                className="grid grid-cols-[minmax(0,240px)_minmax(0,1fr)_auto] items-center gap-6 border-b border-[var(--color-border)] px-5 py-4 last:border-b-0"
              >
                <div className="flex items-center gap-3">
                  <Avatar name={row.name} src={avatarUrl(row.avatarPath)} size={40} />
                  <div className="flex flex-col leading-tight">
                    <span className="text-sm font-semibold">{row.name}</span>
                    <span className="text-muted text-[11px]">{row.roleLabel}</span>
                  </div>
                </div>
                <div className="flex min-w-0 flex-col gap-1.5">
                  <div className="flex h-2.5 overflow-hidden rounded-full bg-[var(--color-neutral-100)]">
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
                    className={`font-heading text-2xl leading-none font-extrabold tabular-nums ${
                      load > 75 ? "text-[var(--color-error-solid)]" : ""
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
