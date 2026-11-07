"use client";

import { useRef, useState } from "react";
import { findMentionQuery } from "@/lib/mentions";

type Member = { id: string; name: string };

/**
 * Yorum, mesaj ve gorev aciklamasi yazarken "@" sonrasi proje uyelerini onerir. Secilen kisi metne
 * @[Ad Soyad](userId) olarak yazilir; render'da baglantiya cevrilir.
 * Metin kontrolsuz (defaultValue) tutulur ki form.reset() calissin.
 */
export function MentionTextarea({
  id,
  name,
  members,
  defaultValue = "",
  rows = 3,
  maxLength = 5000,
  placeholder,
  onInput,
  onSubmitShortcut,
}: {
  id: string;
  name: string;
  members: Member[];
  defaultValue?: string;
  rows?: number;
  maxLength?: number;
  placeholder?: string;
  /** Her tus vurusunda cagrilir (ör. "yazıyor..." bildirimi). */
  onInput?: () => void;
  /** Enter (Shift'siz) ile gonderim; oneri listesi acikken devre disi. */
  onSubmitShortcut?: () => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [query, setQuery] = useState<{ start: number; text: string } | null>(null);
  const [highlight, setHighlight] = useState(0);

  const matches = query
    ? members
        .filter((member) =>
          member.name.toLocaleLowerCase("tr").includes(query.text.toLocaleLowerCase("tr")),
        )
        .slice(0, 6)
    : [];

  function refresh() {
    onInput?.();
    const el = ref.current;
    if (!el) return;
    const found = findMentionQuery(el.value, el.selectionStart);
    setQuery(found ? { start: found.start, text: found.query } : null);
    setHighlight(0);
  }

  function insert(member: Member) {
    const el = ref.current;
    if (!el || !query) return;
    const token = `@[${member.name}](${member.id}) `;
    const before = el.value.slice(0, query.start);
    const after = el.value.slice(el.selectionStart);
    el.value = before + token + after;
    const caret = before.length + token.length;
    el.focus();
    el.setSelectionRange(caret, caret);
    setQuery(null);
  }

  return (
    <div className="relative">
      <textarea
        id={id}
        name={name}
        ref={ref}
        rows={rows}
        defaultValue={defaultValue}
        placeholder={placeholder}
        maxLength={maxLength}
        onInput={refresh}
        onClick={refresh}
        onBlur={() => setQuery(null)}
        onKeyDown={(event) => {
          if (matches.length === 0) {
            if (onSubmitShortcut && event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              onSubmitShortcut();
            }
            return;
          }
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setHighlight((index) => (index + 1) % matches.length);
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setHighlight((index) => (index - 1 + matches.length) % matches.length);
          } else if (event.key === "Enter" || event.key === "Tab") {
            event.preventDefault();
            insert(matches[highlight]);
          } else if (event.key === "Escape") {
            setQuery(null);
          }
        }}
        className="w-full border border-[var(--color-divider)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus-visible:border-[var(--color-accent)]"
      />

      {matches.length > 0 && (
        <ul className="absolute z-20 mt-1 max-h-52 w-64 overflow-y-auto border border-[var(--color-divider)] bg-[var(--color-bg)] py-1 shadow-[var(--shadow-lg)]">
          {matches.map((member, index) => (
            <li key={member.id}>
              <button
                type="button"
                // onBlur secimden once calismasin diye mousedown kullanilir.
                onMouseDown={(event) => {
                  event.preventDefault();
                  insert(member);
                }}
                className={`block w-full px-3 py-1.5 text-left text-sm ${
                  index === highlight
                    ? "bg-[color-mix(in_srgb,var(--color-text)_7%,transparent)]"
                    : "text-muted"
                }`}
              >
                {member.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
