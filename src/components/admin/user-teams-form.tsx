"use client";

import { useActionState } from "react";
import { setUserTeamsAction, type ActionState } from "@/server/actions/users";
import type { TeamOption } from "@/server/queries/teams";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { TeamPicker } from "./team-picker";

/** Yönet penceresindeki birim ataması. */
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
  const toast = useToast();
  const [state, action, pending] = useActionState<ActionState, FormData>(async (prev, formData) => {
    const result = await setUserTeamsAction(prev, formData);
    if (result.ok) toast.show(result.message ?? "Birimler güncellendi.");
    return result;
  }, {});

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="userId" value={userId} />
      <TeamPicker teams={teams} selected={teamIds} legend={`${userName} birimleri`} />
      {state.error && <Alert kind="error">{state.error}</Alert>}
      {state.ok && state.message && <Alert kind="success">{state.message}</Alert>}
      <Button type="submit" disabled={pending} className="self-start">
        {pending ? "Kaydediliyor…" : "Birimleri kaydet"}
      </Button>
    </form>
  );
}
