import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { MENTION_PATTERN } from "@/lib/mentions";

/**
 * Gorev aciklamalari icin kucuk markdown alt kumesi.
 * Harici kutuphane eklemeden, ham HTML uretmeden (yalnizca React elemanlari) render edilir;
 * bu sayede XSS riski olusmaz.
 * Destek: # ## ### baslik, - / * liste, 1. sirali liste, > alinti, ``` kod blogu,
 * satir ici `kod`, **kalin**, *italik*, [metin](adres), @[Ad Soyad](userId) mention.
 */

// Mention kalibi baglanti kalibindan once denenir (ikisi de köşeli parantezle basliyor).
const INLINE_RE = new RegExp(
  [
    MENTION_PATTERN,
    String.raw`\`[^\`]+\``,
    String.raw`\*\*[^*]+\*\*`,
    String.raw`\*[^*
]+\*`,
    String.raw`\[[^\]]+\]\([^)\s]+\)`,
  ]
    .map((pattern) => `(?:${pattern})`)
    .join("|"),
  "g",
);

function safeHref(raw: string): string | null {
  const value = raw.trim();
  // javascript:, data: gibi semalar ve // ile baslayan protokol-goreli adresler disarida.
  if (/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(value) || /^mailto:[^\s@]+@[^\s@]+$/i.test(value)) {
    return value;
  }
  if (value.startsWith("/") && !value.startsWith("//") && !value.includes("\\")) return value;
  return null;
}

function Mention({
  name,
  userId,
  projectId,
}: {
  name: string;
  userId: string;
  projectId?: string;
}) {
  const className =
    "bg-[var(--color-accent-100)] px-1 font-semibold text-[var(--color-accent-800)] hover:bg-[var(--color-accent-200)] whitespace-nowrap";
  if (!projectId) return <span className={className}>@{name}</span>;
  // Kisiye tiklanınca projedeki gorevleri o kisiye gore filtrelenir.
  return (
    <Link href={`/projects/${projectId}?assignee=${userId}`} className={className}>
      @{name}
    </Link>
  );
}

function renderInline(text: string, keyPrefix: string, projectId?: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = new RegExp(INLINE_RE);
  let last = 0;
  let index = 0;
  let match: RegExpExecArray | null;

  while ((match = re.exec(text)) !== null) {
    if (match.index > last) out.push(text.slice(last, match.index));
    const token = match[0];
    const key = `${keyPrefix}-${index++}`;

    if (token.startsWith("@[")) {
      const mention = /^@\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      out.push(
        mention ? (
          <Mention key={key} name={mention[1]} userId={mention[2]} projectId={projectId} />
        ) : (
          <Fragment key={key}>{token}</Fragment>
        ),
      );
    } else if (token.startsWith("`")) {
      out.push(
        <code
          key={key}
          className="bg-[var(--color-neutral-200)] px-1 py-0.5 font-mono text-[0.85em]"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith("**")) {
      out.push(
        <strong key={key} className="font-semibold text-[var(--color-text)]">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith("*")) {
      out.push(<em key={key}>{token.slice(1, -1)}</em>);
    } else {
      const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(token);
      const href = link ? safeHref(link[2]) : null;
      if (link && href) {
        out.push(
          <a
            key={key}
            href={href}
            className="text-[var(--color-text)] underline underline-offset-2 hover:text-[var(--color-accent)]"
            rel="noreferrer"
          >
            {link[1]}
            {href !== link[1] ? <span className="text-muted"> ({href})</span> : null}
          </a>,
        );
      } else {
        out.push(<Fragment key={key}>{token}</Fragment>);
      }
    }
    last = match.index + token.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function withBreaks(lines: string[], keyPrefix: string, projectId?: string): ReactNode[] {
  return lines.flatMap((line, i) => [
    ...(i > 0 ? [<br key={`${keyPrefix}-br-${i}`} />] : []),
    ...renderInline(line, `${keyPrefix}-${i}`, projectId),
  ]);
}

export function Markdown({
  text,
  className = "",
  projectId,
}: {
  text: string;
  className?: string;
  /** Verilirse mention'lar projedeki kisi filtresine baglanir. */
  projectId?: string;
}) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i++;
      continue;
    }

    // Kod blogu
    if (line.trimStart().startsWith("```")) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trimStart().startsWith("```")) body.push(lines[i++]);
      i++; // kapanis
      blocks.push(
        <pre
          key={key++}
          className="overflow-x-auto border border-[var(--color-divider)] bg-[var(--color-neutral-100)] p-3 font-mono text-xs text-[var(--color-text)]"
        >
          <code>{body.join("\n")}</code>
        </pre>,
      );
      continue;
    }

    // Baslik
    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    if (heading) {
      const level = heading[1].length;
      const size = level === 1 ? "text-base" : level === 2 ? "text-sm" : "text-sm";
      blocks.push(
        <p key={key} className={`${size} font-semibold text-[var(--color-text)]`}>
          {renderInline(heading[2], `h${key++}`, projectId)}
        </p>,
      );
      i++;
      continue;
    }

    // Alinti
    if (/^>\s?/.test(line)) {
      const body: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) body.push(lines[i++].replace(/^>\s?/, ""));
      blocks.push(
        <blockquote key={key} className="text-muted border-l-2 border-[var(--color-accent)] pl-3">
          {withBreaks(body, `q${key++}`, projectId)}
        </blockquote>,
      );
      continue;
    }

    // Isaretli / sirali liste
    const bullet = /^\s*[-*]\s+(.*)$/;
    const numbered = /^\s*\d+[.)]\s+(.*)$/;
    if (bullet.test(line) || numbered.test(line)) {
      const ordered = !bullet.test(line);
      const pattern = ordered ? numbered : bullet;
      const items: string[] = [];
      while (i < lines.length && pattern.test(lines[i])) {
        items.push(pattern.exec(lines[i])![1]);
        i++;
      }
      const listKey = key++;
      const content = items.map((item, index) => (
        <li key={index}>{renderInline(item, `l${listKey}-${index}`, projectId)}</li>
      ));
      blocks.push(
        ordered ? (
          <ol key={listKey} className="list-decimal space-y-1 pl-5">
            {content}
          </ol>
        ) : (
          <ul key={listKey} className="list-disc space-y-1 pl-5">
            {content}
          </ul>
        ),
      );
      continue;
    }

    // Paragraf: bos satira kadar, satir sonlari korunur
    const body: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^\s*(?:[-*]\s|\d+[.)]\s|>|#{1,3}\s|```)/.test(lines[i])
    ) {
      body.push(lines[i++]);
    }
    blocks.push(<p key={key}>{withBreaks(body, `p${key++}`, projectId)}</p>);
  }

  return (
    <div className={`space-y-3 text-sm leading-relaxed text-[var(--color-text)] ${className}`}>
      {blocks}
    </div>
  );
}
