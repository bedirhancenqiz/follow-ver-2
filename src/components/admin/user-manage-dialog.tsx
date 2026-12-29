"use client";

import { useState } from "react";
import type { Role } from "@/generated/prisma/client";
import {
  deleteUserAction,
  resetUserTotpAction,
  setUserActiveAction,
  setUserRoleAction,
} from "@/server/actions/users";
import { ResetPasswordForm } from "@/components/admin/reset-password-form";
import { UserTeamsForm } from "@/components/admin/user-teams-form";
import type { TeamOption } from "@/server/queries/teams";
import { Button } from "@/components/ui/button";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { Modal } from "@/components/ui/modal";

export function UserManageDialog({
  user,
  actorIsSuper,
  teams,
  teamIds,
  isSelf = false,
}: {
  user: {
    id: string;
    name: string;
    email: string;
    role: Role;
    isActive: boolean;
  };
  actorIsSuper: boolean;
  teams: TeamOption[];
  teamIds: string[];
  isSelf?: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(true)}>
        Yönet
      </Button>
      {open && (
        <Modal title={`${user.name} — yönet`} onClose={() => setOpen(false)} width={480}>
          <p className="text-muted text-sm">{user.email}</p>

          <section className="flex flex-col gap-2">
            <h3 className="font-heading text-sm font-extrabold">Birimler</h3>
            <UserTeamsForm userId={user.id} userName={user.name} teams={teams} teamIds={teamIds} />
          </section>

          {!isSelf && (
            <>
              <section className="flex flex-col gap-2 border-t border-[var(--color-border)] pt-4">
                <h3 className="font-heading text-sm font-extrabold">Rol</h3>
                <div className="flex flex-wrap gap-2">
                  {user.role !== "MEMBER" && (
                    <form action={setUserRoleAction.bind(null, user.id, "MEMBER")}>
                      <Button type="submit" variant="secondary" size="sm">
                        Üye yap
                      </Button>
                    </form>
                  )}
                  {user.role !== "ADMIN" && (
                    <form action={setUserRoleAction.bind(null, user.id, "ADMIN")}>
                      <Button type="submit" variant="secondary" size="sm">
                        Yönetici yap
                      </Button>
                    </form>
                  )}
                  {actorIsSuper && user.role !== "SUPER_ADMIN" && (
                    <form action={setUserRoleAction.bind(null, user.id, "SUPER_ADMIN")}>
                      <Button type="submit" variant="secondary" size="sm">
                        Süper yönetici yap
                      </Button>
                    </form>
                  )}
                </div>
              </section>

              <section className="flex flex-col gap-2 border-t border-[var(--color-border)] pt-4">
                <h3 className="font-heading text-sm font-extrabold">Şifre sıfırla</h3>
                <ResetPasswordForm userId={user.id} />
              </section>

              <section className="flex flex-col gap-2 border-t border-[var(--color-border)] pt-4">
                <h3 className="font-heading text-sm font-extrabold">Hesap</h3>
                <div className="flex flex-wrap gap-2">
                  <form action={setUserActiveAction.bind(null, user.id, !user.isActive)}>
                    <ConfirmSubmit
                      variant={user.isActive ? "danger" : "secondary"}
                      message={
                        user.isActive
                          ? `${user.name} pasife alınacak ve uygulamaya giremeyecek. Onaylıyor musunuz?`
                          : `${user.name} yeniden aktifleştirilecek. Onaylıyor musunuz?`
                      }
                    >
                      {user.isActive ? "Pasife al" : "Aktifleştir"}
                    </ConfirmSubmit>
                  </form>
                  <form action={resetUserTotpAction.bind(null, user.id)}>
                    <ConfirmSubmit
                      variant="secondary"
                      message={`${user.name} için Google Authenticator kaydı silinecek. Bir sonraki girişte QR ile yeniden kayıt olması gerekir. Onaylıyor musunuz?`}
                    >
                      Auth sıfırla
                    </ConfirmSubmit>
                  </form>
                  <form action={deleteUserAction.bind(null, user.id)}>
                    <ConfirmSubmit
                      message={`${user.name} kalıcı olarak silinecek: giriş yapamaz, tüm proje ve birim üyelikleri kaldırılır, üzerindeki görevler "Atanmamış" olur. Yazdığı yorum ve mesajlar adıyla kalır. Bu işlem geri alınamaz. Onaylıyor musunuz?`}
                    >
                      Sil
                    </ConfirmSubmit>
                  </form>
                </div>
              </section>
            </>
          )}

          <div className="flex justify-end border-t border-[var(--color-border)] pt-4">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Kapat
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
