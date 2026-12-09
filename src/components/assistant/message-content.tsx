"use client";

import { Check, Copy } from "lucide-react";
import { Fragment, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type Block =
  | { t: "h"; level: number; text: string }
  | { t: "p"; text: string }
  | { t: "ul"; items: string[] }
  | { t: "ol"; items: string[] }
  | { t: "fence"; lang: string; text: string };

const UL = /^\s*[-*]\s+/;
const OL = /^\s*\d+[.)]\s+/;
const HEADING = /^(#{1,4})\s+(.*)$/;
const FENCE = /^```(\w*)\s*$/;

/** Small, dependency-free Markdown subset: headings, lists, paragraphs, fenced blocks. */
export function parseBlocks(src: string): Block[] {
  const lines = src.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;

  const startsBlock = (l: string) => !l.trim() || FENCE.test(l.trim()) || HEADING.test(l) || UL.test(l) || OL.test(l);

  while (i < lines.length) {
    const line = lines[i]!;

    const fence = FENCE.exec(line.trim());
    if (fence) {
      const buf: string[] = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i]!.trim())) buf.push(lines[i++]!);
      i++; // closing fence (or EOF for an unterminated block)
      blocks.push({ t: "fence", lang: fence[1] ?? "", text: buf.join("\n").replace(/^\n+|\n+$/g, "") });
      continue;
    }
    if (!line.trim()) {
      i++;
      continue;
    }
    const h = HEADING.exec(line);
    if (h) {
      blocks.push({ t: "h", level: h[1]!.length, text: h[2]! });
      i++;
      continue;
    }
    const listRe = UL.test(line) ? UL : OL.test(line) ? OL : null;
    if (listRe) {
      const items: string[] = [];
      while (i < lines.length && listRe.test(lines[i]!)) {
        items.push(lines[i]!.replace(listRe, ""));
        i++;
        // Indented continuation lines belong to the previous item.
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]!) && !UL.test(lines[i]!) && !OL.test(lines[i]!)) {
          items[items.length - 1] += `\n${lines[i]!.trim()}`;
          i++;
        }
      }
      blocks.push({ t: listRe === UL ? "ul" : "ol", items });
      continue;
    }
    const buf = [line];
    i++;
    while (i < lines.length && !startsBlock(lines[i]!)) buf.push(lines[i++]!);
    blocks.push({ t: "p", text: buf.join("\n") });
  }
  return blocks;
}

const INLINE = /(\*\*[^*\n]+\*\*|`[^`\n]+`|(?<!\w)_[^_\n]+_(?!\w))/g;

/** Inline **bold**, `code`, _italic_. Everything is rendered as React text nodes (never HTML). */
function Inline({ text }: { text: string }): ReactNode {
  return text.split(INLINE).map((part, i) => {
    if (part.length > 4 && part.startsWith("**") && part.endsWith("**")) return <strong key={i} className="font-semibold">{part.slice(2, -2)}</strong>;
    if (part.length > 2 && part.startsWith("`") && part.endsWith("`")) return <code key={i} className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[0.85em]">{part.slice(1, -1)}</code>;
    if (part.length > 2 && part.startsWith("_") && part.endsWith("_") && part !== "_") return <em key={i}>{part.slice(1, -1)}</em>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}

export function CopyButton({ text, label = "Copy", className }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1600);
        } catch {
          toast.error("Couldn't copy. Select the text and copy it manually.");
        }
      }}
      className={cn(
        "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800",
        className,
      )}
    >
      {done ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
      {done ? "Copied" : label}
    </button>
  );
}

export function MessageContent({ content }: { content: string }) {
  const blocks = parseBlocks(content);
  return (
    <div className="space-y-3 text-sm leading-relaxed text-slate-800">
      {blocks.map((b, i) => {
        switch (b.t) {
          case "h":
            return (
              <h3 key={i} className={cn("font-semibold text-slate-900", b.level <= 2 ? "text-base" : "text-sm")}>
                <Inline text={b.text} />
              </h3>
            );
          case "p":
            return (
              <p key={i} className="whitespace-pre-line">
                <Inline text={b.text} />
              </p>
            );
          case "ul":
            return (
              <ul key={i} className="list-disc space-y-1 pl-5 marker:text-slate-300">
                {b.items.map((it, j) => (
                  <li key={j} className="whitespace-pre-line">
                    <Inline text={it} />
                  </li>
                ))}
              </ul>
            );
          case "ol":
            return (
              <ol key={i} className="list-decimal space-y-2 pl-5 marker:font-medium marker:text-slate-400">
                {b.items.map((it, j) => (
                  <li key={j} className="whitespace-pre-line">
                    <Inline text={it} />
                  </li>
                ))}
              </ol>
            );
          case "fence":
            return b.lang === "message" ? (
              <div key={i} className="overflow-hidden rounded-xl border border-brand-100 bg-brand-50/40">
                <div className="flex items-center justify-between border-b border-brand-100 bg-brand-50 px-3 py-1">
                  <span className="text-xs font-semibold text-brand-700">Draft</span>
                  <CopyButton text={b.text} />
                </div>
                <pre className="whitespace-pre-wrap break-words px-3 py-3 font-sans text-sm text-slate-800">{b.text}</pre>
              </div>
            ) : (
              <pre key={i} className="overflow-x-auto rounded-lg bg-night-900 px-3 py-2 font-mono text-xs text-slate-100">
                {b.text}
              </pre>
            );
        }
      })}
    </div>
  );
}
