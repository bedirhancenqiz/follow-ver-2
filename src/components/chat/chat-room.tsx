"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { ALLOWED_ATTACHMENT_EXTENSIONS } from "@/lib/attachment-types";
import type { TypingPayload } from "@/lib/realtime";
import type { ChatMessage, MessagePage } from "@/server/queries/chat";
import {
  loadNewMessagesAction,
  loadOlderMessagesAction,
  markChannelReadAction,
  sendMessageAction,
} from "@/server/actions/chat";
import { useChatSocket, useTypingNotifier } from "@/hooks/use-chat-socket";
import { MentionTextarea } from "@/components/projects/mention-textarea";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ChatMessageItem } from "./chat-message-item";

const ACCEPT = ALLOWED_ATTACHMENT_EXTENSIONS.map((ext) => `.${ext}`).join(",");

/** Sekme arkadayken okunmamis sayisi sayfa basliginda gosterilir. */
let baseTitle: string | null = null;
function showUnreadInTitle(count: number) {
  if (typeof document === "undefined") return;
  baseTitle ??= document.title.replace(/^\(\d+\)\s*/, "");
  document.title = count > 0 ? `(${count}) ${baseTitle}` : baseTitle;
}

export function ChatRoom({
  projectId,
  currentUserId,
  isAdmin,
  members,
  initial,
  canWrite,
}: {
  projectId: string;
  currentUserId: string;
  isAdmin: boolean;
  members: { id: string; name: string }[];
  initial: MessagePage;
  canWrite: boolean;
}) {
  const [messages, setMessages] = useState(initial.messages);
  const [hasMore, setHasMore] = useState(initial.hasMore);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [unread, setUnread] = useState(0);
  const [typingNames, setTypingNames] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [sending, startSending] = useTransition();

  const listRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  // Olay isleyicilerinde guncel deger gerektigi icin state'in yani sira ref tutulur.
  const cursorRef = useRef(initial.cursor);
  const hasMoreRef = useRef(initial.hasMore);
  const loadingRef = useRef(false);
  const lastIdRef = useRef<string | null>(initial.messages.at(-1)?.id ?? null);
  const unreadRef = useRef(0);
  const typingTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const notifyTyping = useTypingNotifier(projectId);

  useEffect(() => {
    lastIdRef.current = messages.at(-1)?.id ?? null;
  }, [messages]);

  // Acilista en alta (veya baglantidaki #m-<id> mesajina) git.
  useEffect(() => {
    const target = window.location.hash.startsWith("#m-")
      ? document.getElementById(window.location.hash.slice(1))
      : null;
    if (target) target.scrollIntoView({ block: "center" });
    else if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, []);

  // Sayfa acildiginda kanal okundu sayilir.
  useEffect(() => {
    void markChannelReadAction(projectId);
  }, [projectId]);

  // Sekme one gelince okundu isaretle.
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState !== "visible") return;
      clearUnread();
      void markChannelReadAction(projectId);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [projectId]);

  useEffect(() => {
    const timers = typingTimers.current;
    return () => {
      for (const timer of timers.values()) clearTimeout(timer);
    };
  }, []);

  function isNearBottom(): boolean {
    const el = listRef.current;
    if (!el) return true;
    return el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  }

  function scrollToBottom() {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }

  function bumpUnread(count: number) {
    unreadRef.current += count;
    setUnread(unreadRef.current);
    showUnreadInTitle(unreadRef.current);
  }

  function clearUnread() {
    unreadRef.current = 0;
    setUnread(0);
    showUnreadInTitle(0);
  }

  function dropMessage(messageId: string) {
    setMessages((prev) => prev.filter((message) => message.id !== messageId));
  }

  function appendMessages(incoming: ChatMessage[]): number {
    if (incoming.length === 0) return 0;
    const stick = isNearBottom();
    setMessages((prev) => {
      const seen = new Set(prev.map((m) => m.id));
      const fresh = incoming.filter((m) => !seen.has(m.id));
      return fresh.length > 0 ? [...prev, ...fresh] : prev;
    });
    requestAnimationFrame(() => {
      if (stick) scrollToBottom();
    });
    return incoming.length;
  }

  async function pullNewMessages(): Promise<number> {
    const incoming = await loadNewMessagesAction(projectId, lastIdRef.current);
    return appendMessages(incoming);
  }

  useChatSocket(projectId, {
    onMessage: (payload) => {
      void pullNewMessages().then((count) => {
        if (count === 0) return;
        const hidden = document.visibilityState !== "visible";
        // Sekme arkadaysa veya kullanici yukarilardaysa okunmamis sayaci artar.
        if (payload.authorId !== currentUserId && (hidden || !isNearBottom())) bumpUnread(count);
        else void markChannelReadAction(projectId);
      });
    },
    onDeleted: (payload) => dropMessage(payload.messageId),
    onTyping: (payload: TypingPayload) => {
      if (payload.userId === currentUserId) return;
      setTypingNames((prev) => ({ ...prev, [payload.userId]: payload.name }));
      const timers = typingTimers.current;
      const existing = timers.get(payload.userId);
      if (existing) clearTimeout(existing);
      timers.set(
        payload.userId,
        setTimeout(() => {
          setTypingNames((prev) => {
            const next = { ...prev };
            delete next[payload.userId];
            return next;
          });
        }, 4000),
      );
    },
    // Baglanti koptuysa kacan mesajlar cekilir.
    onReconnect: () => void pullNewMessages(),
  });

  async function loadOlder() {
    const el = listRef.current;
    if (!el || loadingRef.current || !hasMoreRef.current) return;
    loadingRef.current = true;
    setLoadingOlder(true);
    const previousHeight = el.scrollHeight;
    try {
      const page = await loadOlderMessagesAction(projectId, cursorRef.current);
      setMessages((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        return [...page.messages.filter((m) => !seen.has(m.id)), ...prev];
      });
      cursorRef.current = page.cursor;
      hasMoreRef.current = page.hasMore;
      setHasMore(page.hasMore);
      // Kaydirma konumu korunur: eklenen yukseklik kadar asagi kaydirilir.
      requestAnimationFrame(() => {
        el.scrollTop = el.scrollHeight - previousHeight;
      });
    } catch {
      setError("Eski mesajlar yüklenemedi.");
    } finally {
      loadingRef.current = false;
      setLoadingOlder(false);
    }
  }

  function onScroll() {
    const el = listRef.current;
    if (!el || el.scrollTop > 120) return;
    void loadOlder();
  }

  function submit(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const form = formRef.current;
    if (!form || sending) return;
    const formData = new FormData(form);
    startSending(async () => {
      const result = await sendMessageAction({}, formData);
      if (result.error) {
        setError(result.error);
        return;
      }
      setError(null);
      form.reset();
      if (result.message) appendMessages([result.message]);
      requestAnimationFrame(scrollToBottom);
    });
  }

  const typing = Object.values(typingNames);

  return (
    <div className="flex h-[calc(100vh-14rem)] min-h-96 flex-col overflow-hidden rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] shadow-[var(--shadow-sm)]">
      <div ref={listRef} onScroll={onScroll} className="flex-1 overflow-y-auto">
        <p className="text-muted px-4 py-3 text-center text-xs">
          {loadingOlder
            ? "Eski mesajlar yükleniyor…"
            : hasMore
              ? "Daha eski mesajlar için yukarı kaydırın"
              : "Sohbetin başlangıcı"}
        </p>
        {messages.length === 0 ? (
          <p className="text-muted px-4 py-8 text-center text-sm">
            Henüz mesaj yok. İlk mesajı siz yazın.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--color-border)]">
            {messages.map((message) => (
              <ChatMessageItem
                key={message.id}
                message={message}
                projectId={projectId}
                canWrite={canWrite}
                canDelete={canWrite && (message.author.id === currentUserId || isAdmin)}
                onDeleted={dropMessage}
                onError={setError}
              />
            ))}
          </ul>
        )}
      </div>

      {unread > 0 && (
        <button
          type="button"
          onClick={() => {
            scrollToBottom();
            clearUnread();
            void markChannelReadAction(projectId);
          }}
          className="font-heading cursor-pointer bg-[var(--color-primary)] px-4 py-1.5 text-left text-xs font-bold text-white"
        >
          {unread} yeni mesaj — en alta git
        </button>
      )}

      <div className="text-muted min-h-5 px-4 text-xs">
        {typing.length > 0 && `${typing.join(", ")} yazıyor${typing.length > 1 ? "lar" : ""}…`}
      </div>

      {canWrite ? (
        <form
          ref={formRef}
          onSubmit={submit}
          className="space-y-2 border-t border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3.5"
        >
          <input type="hidden" name="projectId" value={projectId} />
          <MentionTextarea
            id={`chat-${projectId}`}
            name="body"
            members={members}
            rows={2}
            placeholder="Mesaj yazın… @ ile etiketleyin, Enter ile gönderin"
            onInput={notifyTyping}
            onSubmitShortcut={() => submit()}
          />
          <input
            type="file"
            name="files"
            multiple
            accept={ACCEPT}
            className="text-muted w-full text-xs file:mr-3 file:cursor-pointer file:rounded-md file:border file:border-[var(--color-border)] file:bg-[var(--color-surface)] file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-[var(--color-text)] hover:file:border-[var(--color-primary)]"
          />
          {error && <Alert kind="error">{error}</Alert>}
          <Button type="submit" size="sm" disabled={sending}>
            {sending ? "Gönderiliyor…" : "Gönder"}
          </Button>
        </form>
      ) : (
        <p className="text-muted border-t border-[var(--color-border)] p-3 text-sm">
          Arşivlenmiş projede yeni mesaj yazılamaz.
        </p>
      )}
    </div>
  );
}
