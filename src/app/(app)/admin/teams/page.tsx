import type { Metadata } from "next";
import { requireAdmin } from "@/lib/dal";
import { deleteTeamAction, removeTeamMemberAction } from "@/server/actions/teams";
import { loadTeamsForAdmin } from "@/server/queries/teams";
import { AddTeamMemberForm, CreateTeamForm, EditTeamForm } from "@/components/admin/team-forms";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { PageHeader, Section } from "@/components/ui/page-header";
import { TeamChip } from "@/components/ui/team-chip";

export const metadata: Metadata = { title: "Birimler — Follow" };

const PALETTE = ["#1e40af", "#9a3412", "#6b21a8", "#115e59", "#9d174d", "#3f6212"];

export default async function AdminTeamsPage() {
  await requireAdmin();
  const { teams, users } = await loadTeamsForAdmin();

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        kicker="Yönetim"
        title="Birimler"
        description="Birimler görevlerin atandığı ekiplerdir. Görev birime atandığında birimdeki ve o projeye üye olan herkes bildirim alır."
      />

      <div className="grid gap-8 min-[901px]:grid-cols-[minmax(0,1fr)_340px]">
        <Section title="Birimler" count={teams.length} className="order-2 min-[901px]:order-1">
          {teams.length === 0 ? (
            <p className="text-muted py-6 text-sm">
              Henüz birim yok. Sağdaki formdan ilk birimi oluşturun (ör. Yazılım, Satış, Muhasebe).
            </p>
          ) : (
            <ul className="flex flex-col">
              {teams.map((team) => {
                const memberIds = new Set(team.members.map((m) => m.user.id));
                const candidates = users.filter((user) => !memberIds.has(user.id));
                return (
                  <li
                    key={team.id}
                    data-team={team.name}
                    className="flex flex-col gap-3 border-b border-[var(--color-divider)] py-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex min-w-0 flex-col gap-1">
                        <TeamChip name={team.name} color={team.color} size="md" />
                        {team.description && (
                          <p className="text-muted text-sm">{team.description}</p>
                        )}
                        <p className="text-muted text-xs">
                          {team.members.length} üye · {team.openTasks} açık görev
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <EditTeamForm team={team} />
                        <form action={deleteTeamAction.bind(null, team.id)}>
                          <ConfirmSubmit
                            message={`"${team.name}" birimi silinecek. Bu birime atanmış görevler silinmez, birimsiz kalır.`}
                          >
                            Sil
                          </ConfirmSubmit>
                        </form>
                      </div>
                    </div>

                    <div className="flex flex-col gap-3">
                      {team.members.length === 0 ? (
                        <p className="text-muted text-sm">Birimde kimse yok.</p>
                      ) : (
                        <ul className="flex flex-wrap gap-1.5">
                          {team.members.map(({ user }) => (
                            <li
                              key={user.id}
                              className={`flex items-center gap-1 border border-[var(--color-divider)] py-0.5 pr-0.5 pl-2 text-xs ${
                                user.isActive ? "" : "text-muted line-through"
                              }`}
                            >
                              {user.name}
                              <form action={removeTeamMemberAction.bind(null, team.id, user.id)}>
                                <button
                                  type="submit"
                                  aria-label={`${user.name} birimden çıkar`}
                                  title="Birimden çıkar"
                                  className="flex h-5 w-5 items-center justify-center hover:bg-[var(--color-accent-100)] hover:text-[var(--color-accent)]"
                                >
                                  ×
                                </button>
                              </form>
                            </li>
                          ))}
                        </ul>
                      )}
                      <div className="max-w-sm">
                        <AddTeamMemberForm teamId={team.id} candidates={candidates} />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Section>

        <Section title="Yeni birim" className="order-1 min-[901px]:order-2">
          <CreateTeamForm nextColor={PALETTE[teams.length % PALETTE.length]} />
        </Section>
      </div>
    </div>
  );
}
