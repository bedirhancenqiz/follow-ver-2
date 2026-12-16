"use client";

import { useEffect, useRef } from "react";
import { getSocket } from "@/lib/socket-client";
import {
  MESSAGE_DELETED_EVENT,
  MESSAGE_EVENT,
  SUBSCRIBE_EVENT,
  TYPING_EVENT,
  type MessageDeletedPayload,
  type MessageEventPayload,
  type TypingPayload,
} from "@/lib/realtime";

/**
 * Sohbet olaylari: yeni mesaj ve "yazıyor..." bilgisi.
 * Yeni mesaj olayi icerik tasimaz; cagiran taraf mesajlari sunucudan ceker.
 */
export function useChatSocket(
  projectId: string,
  handlers: {
    onMessage: (payload: MessageEventPayload) => void;
    onDeleted: (payload: MessageDeletedPayload) => void;
    onTyping: (payload: TypingPayload) => void;
    onReconnect: () => void;
  },
) {
  // Handler'lar her render'da degisebilir; socket effect'ini yeniden kurmamak icin ref'te tutulur
  // (ref yazimi render sirasinda degil, effect icinde yapilir).
  const ref = useRef(handlers);
  useEffect(() => {
    ref.current = handlers;
  });

  useEffect(() => {
    const socket = getSocket();
    let firstConnect = true;

    const onConnect = () => {
      socket.emit(SUBSCRIBE_EVENT, projectId);
      if (!firstConnect) ref.current.onReconnect();
      firstConnect = false;
    };
    const onMessage = (payload: MessageEventPayload) => {
      if (payload.projectId === projectId) ref.current.onMessage(payload);
    };
    const onDeleted = (payload: MessageDeletedPayload) => {
      if (payload.projectId === projectId) ref.current.onDeleted(payload);
    };
    const onTyping = (payload: TypingPayload) => {
      if (payload.projectId === projectId) ref.current.onTyping(payload);
    };

    socket.on("connect", onConnect);
    socket.on(MESSAGE_EVENT, onMessage);
    socket.on(MESSAGE_DELETED_EVENT, onDeleted);
    socket.on(TYPING_EVENT, onTyping);
    if (socket.connected) onConnect();
    else socket.connect();

    return () => {
      socket.off("connect", onConnect);
      socket.off(MESSAGE_EVENT, onMessage);
      socket.off(MESSAGE_DELETED_EVENT, onDeleted);
      socket.off(TYPING_EVENT, onTyping);
    };
  }, [projectId]);
}

/** "Yazıyor..." bilgisini en fazla iki saniyede bir gonderir. */
export function useTypingNotifier(projectId: string): () => void {
  const lastSent = useRef(0);
  return () => {
    const now = Date.now();
    if (now - lastSent.current < 2000) return;
    lastSent.current = now;
    getSocket().emit(TYPING_EVENT, projectId);
  };
}
