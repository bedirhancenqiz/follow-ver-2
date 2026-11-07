import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/dal";
import { loadMyProjects } from "@/server/queries/projects";
import { PROJECT_ROLE_LABELS } from "@/lib/labels";
import { Badge } from "@/components/ui/badge";
import { NewProjectForm } from "@/components/projects/new-project-form";

export const metadata: Metadata = { title: "Projeler — Follow" };

export default async function ProjectsPage() {
  const user = await requireUser();
  const projects = await loadMyProjects(user.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-zinc-900">Projeler</h1>
          <p className="mt-1 text-sm text-zinc-600">
            Yalnızca üyesi olduğunuz projeler listelenir.
          </p>
        </div>
        {user.role === "ADMIN" && <NewProjectForm />}
      </div>

      {projects.length === 0 ? (
        <p className="rounded-xl border border-dashed border-zinc-300 bg-white px-5 py-8 text-center text-sm text-zinc-500">
          Henüz bir projeye üye değilsiniz.
          {user.role === "ADMIN"
            ? " Yeni bir proje oluşturabilirsiniz."
            : " Proje sahibinden sizi eklemesini isteyin."}
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <li key={project.id}>
              <Link
                href={`/projects/${project.id}`}
                className="block h-full rounded-xl border border-zinc-200 bg-white p-5 hover:border-zinc-400"
              >
                <div className="flex items-center gap-2">
                  <span className="rounded bg-zinc-900 px-1.5 py-0.5 font-mono text-xs text-white">
                    {project.key}
                  </span>
                  <Badge tone={project.role === "OWNER" ? "amber" : "zinc"}>
                    {PROJECT_ROLE_LABELS[project.role]}
                  </Badge>
                  {project.isArchived && <Badge tone="red">Arşiv</Badge>}
                  {project.unreadMessages > 0 && (
                    <span
                      className="ml-auto rounded-full bg-zinc-900 px-2 py-0.5 text-xs font-medium text-white"
                      title="Okunmamış sohbet mesajı"
                    >
                      {project.unreadMessages}
                    </span>
                  )}
                </div>
                <h2 className="mt-3 font-medium text-zinc-900">{project.name}</h2>
                {project.description && (
                  <p className="mt-1 line-clamp-2 text-sm text-zinc-600">{project.description}</p>
                )}
                <p className="mt-4 text-xs text-zinc-500">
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
