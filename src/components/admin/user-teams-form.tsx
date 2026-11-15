"use client";

import { useActionState, useState } from "react";
import { setUserTeamsAction, type ActionState } from "@/server/actions/users";
import type { TeamOption } from "@/server/queries/teams";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { TeamChip } from "@/components/ui/team-chip";
import { useToast } from "@/components/ui/toast";
import { TeamPicker } from "./team-picker";

/** Kullanici satirindaki birimler: rozetler + "Düzenle" ile acilan onay kutulari. */
export function UserTeamsForm({
  userId,
  userName,
  teams,
  teamIds,
}: {
  userId: string;
  userName: string;
  teams: TeamOption[];
  teamIds: string[];
}) {
  const [open, setOpen] = useState(false);
  const toast = useToast();
  const [state, action, pending] = useActionState<ActionState, FormData>(async (prev, formData) => {
    const result = await setUserTeamsAction(prev, formData);
    if (result.ok) {
      setOpen(false);
      toast.show(result.message ?? "Birimler güncellendi.");
    }
    return result;
  }, {});

  const current = teams.filter((team) => teamIds.includes(team.id));

  if (!open) {
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        {current.length === 0 ? (
          <span className="text-muted text-xs">Birim yok</span>
        ) : (
          current.map((team) => <TeamChip key={team.id} name={team.name} color={team.color} />)
        )}
        {teams.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={`${userName} birimlerini düzenle`}
            onClick={() => setOpen(true)}
          >
            Düzenle
          </Button>
        )}
      </div>
    );
  }

  return (
    <form action={action} className="flex min-w-[220px] flex-col gap-2">
      <input type="hidden" name="userId" value={userId} />
      <TeamPicker teams={teams} selected={teamIds} legend={`${userName} birimleri`} />
      {state.error && <Alert kind="error">{state.error}</Alert>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Kaydediliyor…" : "Kaydet"}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
          Vazgeç
        </Button>
      </div>
    </form>
  );
}
