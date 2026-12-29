"use client";

import { useActionState, useState } from "react";
import { setTeamMembersAction, type TeamState } from "@/server/actions/teams";
import type { TeamAssignableUser } from "@/server/queries/teams";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";

/** Birimler ekranındaki üye ataması. */
export function TeamMembersForm({
  teamId,
  teamName,
  users,
  memberIds,
  actorIsSuper,
}: {
  teamId: string;
  teamName: string;
  users: TeamAssignableUser[];
  memberIds: string[];
  actorIsSuper: boolean;
}) {
  const [open, setOpen] = useState(false);
  const toast = useToast();
  const [state, action, pending] = useActionState<TeamState, FormData>(async (prev, formData) => {
    const result = await setTeamMembersAction(prev, formData);
    if (result.ok) {
      setOpen(false);
      toast.show(result.message ?? "Üyeler güncellendi.");
    }
    return result;
  }, {});

  return (
    <>
      <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(true)}>
        Üyeler
      </Button>
      {open && (
        <Modal title={`${teamName} — üyeler`} onClose={() => setOpen(false)} width={480}>
          <form action={action} className="flex flex-col gap-3">
            <input type="hidden" name="teamId" value={teamId} />
            <fieldset>
              <legend className="mb-1.5 text-xs text-[color-mix(in_srgb,var(--color-text)_70%,transparent)]">
                Bu birime atanacak kişiler
              </legend>
              {users.length === 0 ? (
                <p className="text-muted text-xs">Atanacak kullanıcı yok.</p>
              ) : (
                <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto">
                  {users.map((user) => {
                    const locked = !actorIsSuper && user.role === "SUPER_ADMIN";
                    const checked = memberIds.includes(user.id);
                    return (
                      <li key={user.id}>
                        <label
                          className={`flex items-center gap-2 border border-[var(--color-divider)] px-2 py-1.5 text-sm ${
                            locked
                              ? "text-muted"
                              : "cursor-pointer hover:bg-[color-mix(in_srgb,var(--color-text)_7%,transparent)]"
                          } ${user.isActive ? "" : "text-muted"}`}
                        >
                          <input
                            type="checkbox"
                            name={locked ? undefined : "userIds"}
                            value={user.id}
                            defaultChecked={checked}
                            disabled={locked}
                          />
                          <span className="min-w-0 flex-1 truncate">
                            {user.name}
                            {!user.isActive && " (pasif)"}
                            {locked && " (süper yönetici)"}
                          </span>
                          <span className="text-muted truncate text-xs">{user.email}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
            </fieldset>
            {state.error && <Alert kind="error">{state.error}</Alert>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                Vazgeç
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? "Kaydediliyor…" : "Üyeleri kaydet"}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
