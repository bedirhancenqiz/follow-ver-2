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
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="mb-1 flex items-center gap-2 text-[11px] font-bold tracking-[0.12em] text-[var(--color-primary)] uppercase">
            <Link href="/projects" className="hover:underline">
              Projeler
            </Link>
            <span>/</span>
            <span>{project.key}</span>
            {project.isArchived && <Badge tone="red">Arşiv</Badge>}
          </div>
          <h1 className="font-heading text-3xl leading-tight font-extrabold tracking-tight min-[901px]:text-[34px]">
            {project.name}
          </h1>
          {project.description && (
            <p className="text-muted mt-1.5 max-w-2xl text-sm">{project.description}</p>
          )}
        </div>

        {isOwner && (
          <div className="flex flex-wrap items-start gap-2">
            <ProjectSettingsForm
              projectId={project.id}
              name={project.name}
              description={project.description}
              dueReminderDays={project.dueReminderDays}
            />
            <form action={setProjectArchivedAction.bind(null, project.id, !project.isArchived)}>
              <Button type="submit" variant="secondary" size="sm">
                {project.isArchived ? "Arşivden çıkar" : "Arşivle"}
              </Button>
            </form>
            <form action={deleteProjectAction.bind(null, project.id)}>
              <ConfirmSubmit
                message={`"${project.name}" projesi; görevleri, yorumları, dosyaları ve sohbetiyle birlikte kalıcı olarak silinecek. Onaylıyor musunuz?`}
              >
                Sil
              </ConfirmSubmit>
            </form>
          </div>
        )}
      </div>

      <nav className="flex items-center gap-1 border-b border-[var(--color-border)]">
        <Tab href={`/projects/${project.id}`} active={active === "tasks"}>
          Görevler
        </Tab>
        <Tab href={`/projects/${project.id}/chat`} active={active === "chat"}>
          Sohbet
          {unreadMessages > 0 && (
            <span className="font-heading ml-1.5 rounded-full bg-[var(--color-accent)] px-1.5 py-0.5 text-[11px] font-bold text-white">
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
      className={`font-heading -mb-px flex items-center border-b-2 px-3 py-2.5 text-sm font-bold transition-colors ${
        active
          ? "border-[var(--color-primary)] text-[var(--color-primary)]"
          : "text-muted border-transparent hover:text-[var(--color-text)]"
      }`}
    >
      {children}
    </Link>
  );
}
