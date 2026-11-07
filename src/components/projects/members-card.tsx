import { avatarUrl } from "@/lib/uploads";
import { PROJECT_ROLE_LABELS } from "@/lib/labels";
import type { BoardMember } from "@/server/queries/projects";
import { removeProjectMemberAction, setProjectMemberRoleAction } from "@/server/actions/projects";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { AddMemberForm } from "./add-member-form";

export function MembersCard({
  projectId,
  members,
  isOwner,
  addableUsers,
}: {
  projectId: string;
  members: BoardMember[];
  isOwner: boolean;
  addableUsers: { id: string; name: string; email: string }[];
}) {
  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-5">
      <h2 className="font-medium text-zinc-900">
        Üyeler <span className="text-sm font-normal text-zinc-500">({members.length})</span>
      </h2>

      <ul className="mt-3 divide-y divide-zinc-100">
        {members.map((member) => (
          <li key={member.userId} className="flex items-center gap-3 py-2">
            <Avatar name={member.user.name} src={avatarUrl(member.user.avatarPath)} size={28} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-zinc-900">
                {member.user.name}
                {!member.user.isActive && (
                  <span className="ml-2 text-xs font-normal text-zinc-400">(pasif)</span>
                )}
              </p>
              <p className="truncate text-xs text-zinc-500">{member.user.email}</p>
            </div>
            <Badge tone={member.role === "OWNER" ? "amber" : "zinc"}>
              {PROJECT_ROLE_LABELS[member.role]}
            </Badge>
            {isOwner && (
              <div className="flex gap-1">
                <form
                  action={setProjectMemberRoleAction.bind(
                    null,
                    projectId,
                    member.userId,
                    member.role === "OWNER" ? "MEMBER" : "OWNER",
                  )}
                >
                  <Button type="submit" variant="ghost" size="sm">
                    {member.role === "OWNER" ? "Üye yap" : "Sahip yap"}
                  </Button>
                </form>
                <form action={removeProjectMemberAction.bind(null, projectId, member.userId)}>
                  <ConfirmSubmit
                    message={`${member.user.name} projeden çıkarılacak. Üzerindeki görevler atanmamış olarak kalır.`}
                  >
                    Çıkar
                  </ConfirmSubmit>
                </form>
              </div>
            )}
          </li>
        ))}
      </ul>

      {isOwner && (
        <div className="mt-4 border-t border-zinc-100 pt-4">
          <AddMemberForm projectId={projectId} users={addableUsers} />
        </div>
      )}
    </section>
  );
}
