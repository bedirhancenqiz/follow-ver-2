"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { getSocket } from "@/lib/socket-client";
import { PROJECT_EVENTS, SUBSCRIBE_EVENT, type ProjectEventPayload } from "@/lib/realtime";

/**
 * Baglanti koptugunda socket.io kendiliginden yeniden baglanir; yeniden baglandiginda
 * kacirilan degisiklikler icin sunucudan taze veri cekilir (router.refresh()).
 */
let everConnected = false;

function markConnected() {
  everConnected = true;
}

function subscribeConnection(onChange: () => void): () => void {
  const socket = getSocket();
  const handler = () => {
    markConnected();
    onChange();
  };
  socket.on("connect", handler);
  socket.on("disconnect", onChange);
  return () => {
    socket.off("connect", handler);
    socket.off("disconnect", onChange);
  };
}

// Ilk baglanti kurulana kadar "bagli" sayilir: sayfa acilisinda uyari yanip sonmez.
function connectionSnapshot(): boolean {
  return getSocket().connected || !everConnected;
}

export function useProjectSocket(
  projectId: string,
  currentUserId?: string,
): { connected: boolean } {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const connected = useSyncExternalStore(subscribeConnection, connectionSnapshot, () => true);

  useEffect(() => {
    const socket = getSocket();
    let firstConnect = true;

    // Kisa araliktaki olaylar tek yenilemede toplanir.
    const refresh = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => router.refresh(), 200);
    };

    const onEvent = (payload: ProjectEventPayload) => {
      if (payload.projectId !== projectId) return;
      // Kendi islemimizin sonucu zaten revalidatePath ile geldi.
      if (currentUserId && payload.actorId === currentUserId) return;
      refresh();
    };

    const onConnect = () => {
      socket.emit(SUBSCRIBE_EVENT, projectId);
      // Yeniden baglanmada (ilk baglantida degil) kopukluk sirasindaki degisiklikleri al.
      if (!firstConnect) refresh();
      firstConnect = false;
    };

    socket.on("connect", onConnect);
    for (const event of PROJECT_EVENTS) socket.on(event, onEvent);
    if (socket.connected) onConnect();
    else socket.connect();

    return () => {
      socket.off("connect", onConnect);
      for (const event of PROJECT_EVENTS) socket.off(event, onEvent);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [projectId, currentUserId, router]);

  return { connected };
}
