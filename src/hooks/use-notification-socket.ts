"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { getSocket } from "@/lib/socket-client";
import { NOTIFICATION_EVENT, type NotificationEventPayload } from "@/lib/realtime";

/**
 * Bildirim olayi icerik tasimaz: olay gelince sunucudan taze zil verisi cekilir.
 * Kullanici kisisel odasina (user:{id}) baglantida otomatik alinir, abonelik gerekmez.
 */
export function useNotificationSocket(currentUserId: string): void {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const socket = getSocket();

    const onNotification = (payload: NotificationEventPayload) => {
      // Kendi islemimizin bildirimi olmaz, yine de gelirse yok sayilir.
      if (payload.actorId === currentUserId) return;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => router.refresh(), 200);
    };

    socket.on(NOTIFICATION_EVENT, onNotification);
    if (!socket.connected) socket.connect();

    return () => {
      socket.off(NOTIFICATION_EVENT, onNotification);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [currentUserId, router]);
}
