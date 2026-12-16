import type { Metadata } from "next";
import { requireProjectMember } from "@/lib/dal";
import { isAdminRole } from "@/lib/roles";
import { getOrCreateProjectChannel, loadMessagePage } from "@/server/queries/chat";
import { loadProjectMemberOptions } from "@/server/queries/projects";
import { ProjectHeader } from "@/components/projects/project-header";
import { ChatRoom } from "@/components/chat/chat-room";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const { project } = await requireProjectMember(id);
  return { title: `${project.name} sohbeti — Follow` };
}

export default async function ChatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await requireProjectMember(id);

  // Proje basina tek kanal; ilk ziyarette olusturulur.
  const channel = await getOrCreateProjectChannel(id, access.project.name);
  const [initial, members] = await Promise.all([
    loadMessagePage(channel.id),
    loadProjectMemberOptions(id),
  ]);

  return (
    <div className="space-y-6">
      <ProjectHeader project={access.project} isOwner={access.isOwner} active="chat" />
      <ChatRoom
        projectId={id}
        currentUserId={access.user.id}
        isAdmin={isAdminRole(access.user.role)}
        members={members}
        initial={initial}
        canWrite={!access.project.isArchived}
      />
    </div>
  );
}
