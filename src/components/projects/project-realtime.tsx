"use client";

import { useProjectSocket } from "@/hooks/use-project-socket";

/**
 * Projenin canli guncellemelerine abone olur (gorev/yorum degisiklikleri).
 * Ekranda yalnizca baglanti koptugunda bir uyari gosterir.
 */
export function ProjectRealtime({
  projectId,
  currentUserId,
}: {
  projectId: string;
  currentUserId: string;
}) {
  const { connected } = useProjectSocket(projectId, currentUserId);
  if (connected) return null;

  return (
    <p
      role="status"
      className="border border-[var(--color-accent)] bg-[var(--color-accent-100)] px-3 py-2 text-sm text-[var(--color-accent-800)]"
    >
      Canlı bağlantı koptu, yeniden bağlanılıyor… Değişiklikler bağlantı kurulunca yansıyacak.
    </p>
  );
}
