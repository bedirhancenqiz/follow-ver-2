import type { Metadata } from "next";
import { requireAdmin } from "@/lib/dal";
import { isSuperAdminRole } from "@/lib/roles";
import Link from "next/link";
import { deleteTeamAction } from "@/server/actions/teams";
import { loadTeamsForAdmin, loadUsersForTeamAdmin } from "@/server/queries/teams";
import { CreateTeamForm, EditTeamForm } from "@/components/admin/team-forms";
import { TeamMembersForm } from "@/components/admin/team-members-form";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { PageHeader, Section } from "@/components/ui/page-header";
import { TeamChip } from "@/components/ui/team-chip";

export const metadata: Metadata = { title: "Birimler — Follow" };

const PALETTE = ["#1e40af", "#9a3412", "#6b21a8", "#115e59", "#9d174d", "#3f6212"];

export default async function AdminTeamsPage() {
  const admin = await requireAdmin();
  const actorIsSuper = isSuperAdminRole(admin.role);
  const [teams, users] = await Promise.all([loadTeamsForAdmin(), loadUsersForTeamAdmin()]);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        kicker="Yönetim"
        title="Birimler"
        description="Birimler görevlerin atandığı ekiplerdir. Görev birime atandığında birimdeki ve o projeye üye olan herkes bildirim alır."
      />
      <p className="text-muted -mt-4 text-sm">
        Birime kullanıcı atamak için satırdaki Üyeler düğmesini kullanın. Aynı atama{" "}
        <Link href="/admin/users" className="text-[var(--color-accent)] hover:underline">
          Kullanıcılar
        </Link>{" "}
        sayfasından da yapılabilir.
      </p>

      <div className="grid gap-8 min-[901px]:grid-cols-[minmax(0,1fr)_340px]">
        <Section title="Birimler" count={teams.length} className="order-2 min-[901px]:order-1">
          {teams.length === 0 ? (
            <p className="text-muted py-6 text-sm">
              Henüz birim yok. Sağdaki formdan ilk birimi oluşturun (ör. Yazılım, Satış, Muhasebe).
            </p>
          ) : (
            <ul className="flex flex-col">
              {teams.map((team) => {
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
                        <TeamMembersForm
                          teamId={team.id}
                          teamName={team.name}
                          users={users}
                          memberIds={team.members.map(({ user }) => user.id)}
                          actorIsSuper={actorIsSuper}
                        />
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

                    {team.members.length === 0 ? (
                      <p className="text-muted text-sm">Birimde kimse yok.</p>
                    ) : (
                      <ul className="flex flex-wrap gap-1.5">
                        {team.members.map(({ user }) => (
                          <li
                            key={user.id}
                            className={`border border-[var(--color-divider)] px-2 py-0.5 text-xs ${
                              user.isActive ? "" : "text-muted line-through"
                            }`}
                          >
                            {user.name}
                          </li>
                        ))}
                      </ul>
                    )}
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
