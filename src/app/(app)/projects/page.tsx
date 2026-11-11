import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/dal";
import { loadMyProjects } from "@/server/queries/projects";
import { PROJECT_ROLE_LABELS } from "@/lib/labels";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { NewProjectForm } from "@/components/projects/new-project-form";

export const metadata: Metadata = { title: "Projeler — Follow" };

export default async function ProjectsPage() {
  const user = await requireUser();
  const projects = await loadMyProjects(user.id);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        kicker={`${projects.length} proje`}
        title="Projeler"
        description="Yalnızca üyesi olduğunuz projeler listelenir."
      />

      {user.role === "ADMIN" && (
        <div className="flex items-start">
          <NewProjectForm />
        </div>
      )}

      {projects.length === 0 ? (
        <p className="text-muted border border-dashed border-[var(--color-divider)] px-5 py-8 text-center text-sm">
          Henüz bir projeye üye değilsiniz.
          {user.role === "ADMIN"
            ? " Yeni bir proje oluşturabilirsiniz."
            : " Proje sahibinden sizi eklemesini isteyin."}
        </p>
      ) : (
        <ul className="grid gap-4 min-[901px]:grid-cols-3">
          {projects.map((project) => (
            <li key={project.id}>
              <Link
                href={`/projects/${project.id}`}
                className="flex h-full flex-col border border-[var(--color-divider)] bg-[var(--color-surface)] p-5 hover:border-[var(--color-accent)]"
              >
                <div className="flex items-center gap-2">
                  <span className="text-[11px] tracking-wide text-[var(--color-accent-700)]">
                    {project.key}
                  </span>
                  <Badge tone={project.role === "OWNER" ? "amber" : "zinc"}>
                    {PROJECT_ROLE_LABELS[project.role]}
                  </Badge>
                  {project.isArchived && <Badge tone="red">Arşiv</Badge>}
                  {project.unreadMessages > 0 && (
                    <span
                      className="ml-auto bg-[var(--color-accent)] px-2 py-0.5 text-xs font-semibold text-[var(--color-bg)]"
                      title="Okunmamış sohbet mesajı"
                    >
                      {project.unreadMessages}
                    </span>
                  )}
                </div>
                <h2 className="font-heading mt-3 text-lg font-extrabold">{project.name}</h2>
                {project.description && (
                  <p className="text-muted mt-1 line-clamp-2 text-sm">{project.description}</p>
                )}
                <p className="text-muted mt-auto pt-4 text-xs">
                  {project.openTasks} açık görev · {project._count.tasks} toplam ·{" "}
                  {project._count.members} üye
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
