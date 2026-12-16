import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/dal";
import { isAdminRole, roleLabel } from "@/lib/roles";
import { appUrl } from "@/lib/mail";
import {
  cancelInvitationAction,
  deleteUserAction,
  resendInvitationAction,
  setUserActiveAction,
  setUserRoleAction,
} from "@/server/actions/users";
import { InviteForm } from "@/components/admin/invite-form";
import { CreateUserForm } from "@/components/admin/create-user-form";
import { ResetPasswordForm } from "@/components/admin/reset-password-form";
import { UserTeamsForm } from "@/components/admin/user-teams-form";
import { loadTeamOptions } from "@/server/queries/teams";
import { Button } from "@/components/ui/button";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { Badge } from "@/components/ui/badge";
import {
  PageHeader,
  Section,
  TABLE_HEAD_ROW,
  TABLE_ROW,
  TABLE_TD,
  TABLE_TH,
} from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Kullanıcılar — Follow" };

const dateFmt = new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeStyle: "short" });

export default async function AdminUsersPage() {
  const admin = await requireAdmin();

  const [users, invitations, teams] = await Promise.all([
    prisma.user.findMany({
      where: { deletedAt: null },
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
        lastSeenAt: true,
        teamMemberships: { select: { teamId: true } },
      },
    }),
    prisma.invitation.findMany({
      where: { status: "PENDING", expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
      include: { invitedBy: { select: { name: true } } },
    }),
    loadTeamOptions(),
  ]);
  const teamName = new Map(teams.map((team) => [team.id, team.name]));

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        kicker="Yönetim"
        title="Kullanıcılar"
        description="Ekip üyelerini davet edin, oluşturun, birimlere atayın ve yönetin."
      />

      <div className="grid gap-8 min-[901px]:grid-cols-2">
        <Section title="E-posta ile davet et">
          <InviteForm teams={teams} />
        </Section>
        <Section title="Doğrudan oluştur">
          <CreateUserForm teams={teams} />
        </Section>
      </div>

      <Section title="Üyeler" count={users.length}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-3xl text-sm">
            <thead>
              <tr className={TABLE_HEAD_ROW}>
                <th className={TABLE_TH}>Ad</th>
                <th className={TABLE_TH}>E-posta</th>
                <th className={TABLE_TH}>Rol</th>
                <th className={TABLE_TH}>Birimler</th>
                <th className={TABLE_TH}>Durum</th>
                <th className={TABLE_TH}>Kayıt</th>
                <th className={`${TABLE_TH} text-right`}>İşlemler</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const isSelf = u.id === admin.id;
                return (
                  <tr key={u.id} className={`${TABLE_ROW} ${u.isActive ? "" : "text-muted"}`}>
                    <td className={`${TABLE_TD} font-semibold`}>
                      {u.name} {isSelf && <span className="text-muted text-xs">(siz)</span>}
                    </td>
                    <td className={TABLE_TD}>{u.email}</td>
                    <td className={TABLE_TD}>
                      <Badge tone={isAdminRole(u.role) ? "amber" : "zinc"}>
                        {roleLabel(u.role)}
                      </Badge>
                    </td>
                    <td className={TABLE_TD}>
                      <UserTeamsForm
                        userId={u.id}
                        userName={u.name}
                        teams={teams}
                        teamIds={u.teamMemberships.map((m) => m.teamId)}
                      />
                    </td>
                    <td className={TABLE_TD}>
                      <Badge tone={u.isActive ? "green" : "red"}>
                        {u.isActive ? "Aktif" : "Pasif"}
                      </Badge>
                    </td>
                    <td className={`${TABLE_TD} whitespace-nowrap tabular-nums`}>
                      {dateFmt.format(u.createdAt)}
                    </td>
                    <td className={TABLE_TD}>
                      {!isSelf && (
                        <div className="flex flex-wrap items-center justify-end gap-1">
                          <form
                            action={setUserRoleAction.bind(
                              null,
                              u.id,
                              u.role === "ADMIN" ? "MEMBER" : "ADMIN",
                            )}
                          >
                            <Button type="submit" variant="ghost" size="sm">
                              {u.role === "ADMIN" ? "Üye yap" : "Yönetici yap"}
                            </Button>
                          </form>
                          <form action={setUserActiveAction.bind(null, u.id, !u.isActive)}>
                            <Button
                              type="submit"
                              variant={u.isActive ? "danger" : "secondary"}
                              size="sm"
                            >
                              {u.isActive ? "Pasife al" : "Aktifleştir"}
                            </Button>
                          </form>
                          <ResetPasswordForm userId={u.id} />
                          <form action={deleteUserAction.bind(null, u.id)}>
                            <ConfirmSubmit
                              message={`${u.name} kalıcı olarak silinecek: giriş yapamaz, tüm proje ve birim üyelikleri kaldırılır, üzerindeki görevler "Atanmamış" olur. Yazdığı yorum ve mesajlar adıyla kalır. Bu işlem geri alınamaz. Onaylıyor musunuz?`}
                            >
                              Sil
                            </ConfirmSubmit>
                          </form>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="Bekleyen davetler" count={invitations.length}>
        {invitations.length === 0 ? (
          <p className="text-muted py-4 text-sm">Bekleyen davet yok.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-3xl text-sm">
              <thead>
                <tr className={TABLE_HEAD_ROW}>
                  <th className={TABLE_TH}>E-posta</th>
                  <th className={TABLE_TH}>Rol</th>
                  <th className={TABLE_TH}>Birimler</th>
                  <th className={TABLE_TH}>Davet eden</th>
                  <th className={TABLE_TH}>Son geçerlilik</th>
                  <th className={TABLE_TH}>Bağlantı</th>
                  <th className={`${TABLE_TH} text-right`}>İşlemler</th>
                </tr>
              </thead>
              <tbody>
                {invitations.map((inv) => (
                  <tr key={inv.id} className={TABLE_ROW}>
                    <td className={TABLE_TD}>{inv.email}</td>
                    <td className={TABLE_TD}>{inv.role === "ADMIN" ? "Yönetici" : "Üye"}</td>
                    <td className={TABLE_TD}>
                      {inv.teamIds
                        .map((id) => teamName.get(id))
                        .filter(Boolean)
                        .join(", ") || <span className="text-muted">—</span>}
                    </td>
                    <td className={TABLE_TD}>{inv.invitedBy.name}</td>
                    <td className={`${TABLE_TD} whitespace-nowrap tabular-nums`}>
                      {dateFmt.format(inv.expiresAt)}
                    </td>
                    <td className={TABLE_TD}>
                      <code className="text-muted text-xs break-all select-all">
                        {appUrl(`/invite/${inv.token}`)}
                      </code>
                    </td>
                    <td className={TABLE_TD}>
                      <div className="flex justify-end gap-1">
                        <form action={resendInvitationAction.bind(null, inv.id)}>
                          <Button type="submit" variant="ghost" size="sm">
                            Yeniden gönder
                          </Button>
                        </form>
                        <form action={cancelInvitationAction.bind(null, inv.id)}>
                          <Button type="submit" variant="danger" size="sm">
                            İptal
                          </Button>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
    </div>
  );
}
