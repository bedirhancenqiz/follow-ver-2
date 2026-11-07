import type { BoardTag } from "@/server/queries/projects";
import { deleteTagAction } from "@/server/actions/projects";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { TagChip } from "./tag-chip";
import { TagForm } from "./tag-form";

export function TagsCard({
  projectId,
  tags,
  isOwner,
}: {
  projectId: string;
  tags: BoardTag[];
  isOwner: boolean;
}) {
  return (
    <section className="border border-[var(--color-divider)] bg-[var(--color-surface)] p-5">
      <h2 className="font-heading font-extrabold">
        Etiketler <span className="text-muted text-sm font-normal">({tags.length})</span>
      </h2>

      {tags.length === 0 ? (
        <p className="text-muted mt-3 text-sm">Henüz etiket yok.</p>
      ) : (
        <ul className="mt-3 flex flex-wrap items-center gap-2">
          {tags.map((tag) => (
            <li key={tag.id} className="flex items-center gap-1">
              <TagChip name={tag.name} color={tag.color} />
              {isOwner && (
                <form action={deleteTagAction.bind(null, projectId, tag.id)}>
                  <ConfirmSubmit
                    variant="ghost"
                    message={`"${tag.name}" etiketi silinecek ve görevlerden kaldırılacak.`}
                  >
                    ×
                  </ConfirmSubmit>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}

      {isOwner && (
        <div className="mt-4 border-t border-[var(--color-divider)] pt-4">
          <TagForm projectId={projectId} />
        </div>
      )}
    </section>
  );
}
