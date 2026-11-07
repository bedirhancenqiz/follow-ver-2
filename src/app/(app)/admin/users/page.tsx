import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/dal";
import { appUrl } from "@/lib/mail";
import {
  cancelInvitationAction,
  resendInvitationAction,
  setUserActiveAction,
  setUserRoleAction,
} from "@/server/actions/users";
import { InviteForm } from "@/components/admin/invite-form";
import { CreateUserForm } from "@/components/admin/create-user-form";
import { ResetPasswordForm } from "@/components/admin/reset-password-form";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = { title: "Kullanıcılar — Follow" };

const dateFmt = new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeStyle: "short" });

export default async function AdminUsersPage() {
  const admin = await requireAdmin();

  const [users, invitations] = await Promise.all([
    prisma.user.findMany({
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
        lastSeenAt: true,
      },
    }),
    prisma.invitation.findMany({
      where: { status: "PENDING", expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
      include: { invitedBy: { select: { name: true } } },
    }),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-zinc-900">Kullanıcılar</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Ekip üyelerini davet edin, oluşturun ve yönetin.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="rounded-xl border border-zinc-200 bg-white p-5">
          <h2 className="mb-3 font-medium text-zinc-900">E-posta ile davet et</h2>
          <InviteForm />
        </section>
        <section className="rounded-xl border border-zinc-200 bg-white p-5">
          <h2 className="mb-3 font-medium text-zinc-900">Doğrudan oluştur</h2>
          <CreateUserForm />
        </section>
      </div>

      <section className="rounded-xl border border-zinc-200 bg-white">
        <h2 className="border-b border-zinc-200 px-5 py-3 font-medium text-zinc-900">
          Üyeler <span className="text-sm font-normal text-zinc-500">({users.length})</span>
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-zinc-50 text-left text-xs text-zinc-500 uppercase">
              <tr>
                <th className="px-5 py-2">Ad</th>
                <th className="px-5 py-2">E-posta</th>
                <th className="px-5 py-2">Rol</th>
                <th className="px-5 py-2">Durum</th>
                <th className="px-5 py-2">Kayıt</th>
                <th className="px-5 py-2 text-right">İşlemler</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {users.map((u) => {
                const isSelf = u.id === admin.id;
                return (
                  <tr key={u.id} className={u.isActive ? "" : "text-zinc-400"}>
                    <td className="px-5 py-2 font-medium">
                      {u.name} {isSelf && <span className="text-xs text-zinc-400">(siz)</span>}
                    </td>
                    <td className="px-5 py-2">{u.email}</td>
                    <td className="px-5 py-2">
                      <Badge tone={u.role === "ADMIN" ? "amber" : "zinc"}>
                        {u.role === "ADMIN" ? "Yönetici" : "Üye"}
                      </Badge>
                    </td>
                    <td className="px-5 py-2">
                      <Badge tone={u.isActive ? "green" : "red"}>
                        {u.isActive ? "Aktif" : "Pasif"}
                      </Badge>
                    </td>
                    <td className="px-5 py-2 whitespace-nowrap">{dateFmt.format(u.createdAt)}</td>
                    <td className="px-5 py-2">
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
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-xl border border-zinc-200 bg-white">
        <h2 className="border-b border-zinc-200 px-5 py-3 font-medium text-zinc-900">
          Bekleyen davetler{" "}
          <span className="text-sm font-normal text-zinc-500">({invitations.length})</span>
        </h2>
        {invitations.length === 0 ? (
          <p className="px-5 py-4 text-sm text-zinc-500">Bekleyen davet yok.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-zinc-50 text-left text-xs text-zinc-500 uppercase">
                <tr>
                  <th className="px-5 py-2">E-posta</th>
                  <th className="px-5 py-2">Rol</th>
                  <th className="px-5 py-2">Davet eden</th>
                  <th className="px-5 py-2">Son geçerlilik</th>
                  <th className="px-5 py-2">Bağlantı</th>
                  <th className="px-5 py-2 text-right">İşlemler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {invitations.map((inv) => (
                  <tr key={inv.id}>
                    <td className="px-5 py-2">{inv.email}</td>
                    <td className="px-5 py-2">{inv.role === "ADMIN" ? "Yönetici" : "Üye"}</td>
                    <td className="px-5 py-2">{inv.invitedBy.name}</td>
                    <td className="px-5 py-2 whitespace-nowrap">{dateFmt.format(inv.expiresAt)}</td>
                    <td className="px-5 py-2">
                      <code className="text-xs break-all text-zinc-600 select-all">
                        {appUrl(`/invite/${inv.token}`)}
                      </code>
                    </td>
                    <td className="px-5 py-2">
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
      </section>
    </div>
  );
}
