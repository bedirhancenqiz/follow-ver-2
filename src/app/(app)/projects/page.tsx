import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/dal";
import { isAdminRole } from "@/lib/roles";
import { loadMyProjects } from "@/server/queries/projects";
import { PROJECT_ROLE_LABELS } from "@/lib/labels";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { NewProjectForm } from "@/components/projects/new-project-form";

export const metadata: Metadata = { title: "Projeler — Follow" };

export default async function ProjectsPage() {
  const user = await requireUser();
  const isAdmin = isAdminRole(user.role);
  const projects = await loadMyProjects(user.id);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        kicker={`${projects.length} proje`}
        title="Projeler"
        description="Yalnızca üyesi olduğunuz projeler listelenir."
        actions={isAdmin ? <NewProjectForm /> : undefined}
      />

      {projects.length === 0 ? (
        <p className="text-muted rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-12 text-center text-sm">
          Henüz bir projeye üye değilsiniz.
          {isAdmin
            ? " Yeni bir proje oluşturabilirsiniz."
            : " Proje sahibinden sizi eklemesini isteyin."}
        </p>
      ) : (
        <ul className="grid gap-4 min-[901px]:grid-cols-3">
          {projects.map((project) => (
            <li key={project.id}>
              <Link
                href={`/projects/${project.id}`}
                className="group flex h-full flex-col rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)] transition-all hover:border-[var(--color-accent-300)] hover:shadow-[var(--shadow-md)]"
              >
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-[var(--color-primary-light)] px-2 py-0.5 text-[11px] font-bold tracking-wide text-[var(--color-primary)]">
                    {project.key}
                  </span>
                  <Badge tone={project.role === "OWNER" ? "amber" : "zinc"}>
                    {PROJECT_ROLE_LABELS[project.role]}
                  </Badge>
                  {project.isArchived && <Badge tone="red">Arşiv</Badge>}
                  {project.unreadMessages > 0 && (
                    <span
                      className="ml-auto rounded-full bg-[var(--color-accent)] px-2 py-0.5 text-xs font-bold text-white"
                      title="Okunmamış sohbet mesajı"
                    >
                      {project.unreadMessages}
                    </span>
                  )}
                </div>
                <h2 className="font-heading mt-3 text-lg font-extrabold transition-colors group-hover:text-[var(--color-primary)]">
                  {project.name}
                </h2>
                {project.description && (
                  <p className="text-muted mt-1 line-clamp-2 text-sm">{project.description}</p>
                )}
                <p className="text-muted mt-auto border-t border-[var(--color-border)] pt-3 text-xs">
                  <span className="font-semibold text-[var(--color-text)]">
                    {project.openTasks}
                  </span>{" "}
                  açık görev · {project._count.tasks} toplam · {project._count.members} üye
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
