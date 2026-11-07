import Link from "next/link";
import type { ProjectSummary } from "@/lib/dal";
import { deleteProjectAction, setProjectArchivedAction } from "@/server/actions/projects";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { ProjectSettingsForm } from "./project-settings-form";

export function ProjectHeader({
  project,
  isOwner,
  active = "tasks",
  unreadMessages = 0,
}: {
  project: ProjectSummary;
  isOwner: boolean;
  active?: "tasks" | "chat" | "activity";
  unreadMessages?: number;
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-sm">
            <Link href="/projects" className="text-zinc-500 hover:text-zinc-900">
              Projeler
            </Link>
            <span className="text-zinc-300">/</span>
            <span className="rounded bg-zinc-900 px-1.5 py-0.5 font-mono text-xs text-white">
              {project.key}
            </span>
            {project.isArchived && <Badge tone="red">Arşiv</Badge>}
          </div>
          <h1 className="mt-2 text-2xl font-semibold text-zinc-900">{project.name}</h1>
          {project.description && (
            <p className="mt-1 max-w-2xl text-sm text-zinc-600">{project.description}</p>
          )}
        </div>

        {isOwner && (
          <div className="flex flex-wrap items-start gap-2">
            <ProjectSettingsForm
              projectId={project.id}
              name={project.name}
              description={project.description}
            />
            <form action={setProjectArchivedAction.bind(null, project.id, !project.isArchived)}>
              <Button type="submit" variant="secondary" size="sm">
                {project.isArchived ? "Arşivden çıkar" : "Arşivle"}
              </Button>
            </form>
            <form action={deleteProjectAction.bind(null, project.id)}>
              <ConfirmSubmit
                message={`"${project.name}" projesi, görevleri ve etiketleri kalıcı olarak silinecek. Onaylıyor musunuz?`}
              >
                Sil
              </ConfirmSubmit>
            </form>
          </div>
        )}
      </div>

      <nav className="flex items-center gap-1 border-b border-zinc-200">
        <Tab href={`/projects/${project.id}`} active={active === "tasks"}>
          Görevler
        </Tab>
        <Tab href={`/projects/${project.id}/chat`} active={active === "chat"}>
          Sohbet
          {unreadMessages > 0 && (
            <span className="ml-1.5 rounded-full bg-zinc-900 px-1.5 py-0.5 text-xs text-white">
              {unreadMessages}
            </span>
          )}
        </Tab>
        <Tab href={`/projects/${project.id}/activity`} active={active === "activity"}>
          Aktivite
        </Tab>
      </nav>
    </div>
  );
}

function Tab({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${
        active
          ? "border-zinc-900 text-zinc-900"
          : "border-transparent text-zinc-500 hover:text-zinc-900"
      }`}
    >
      {children}
    </Link>
  );
}
