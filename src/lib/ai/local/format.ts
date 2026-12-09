import { diffDays, fmtDay, relativeDay } from "../../time";
import type { CtxEvent } from "../types";

export function pl(n: number, word: string, plural = `${word}s`): string {
  return `${n} ${n === 1 ? word : plural}`;
}

export function list(items: string[], max = items.length): string {
  const shown = items.slice(0, max).map((i) => `- ${i}`);
  if (items.length > max) shown.push(`- …and ${items.length - max} more`);
  return shown.join("\n");
}

export function dueText(due: string, today: string): string {
  const n = diffDays(today, due);
  if (n === 0) return "due today";
  if (n < 0) return `${-n} day${n === -1 ? "" : "s"} overdue`;
  return `due in ${n} day${n === 1 ? "" : "s"}`;
}

export function eventWhen(e: CtxEvent, today: string): string {
  const day = relativeDay(e.date, today);
  return `${day === "Today" || day === "Tomorrow" ? day : fmtDay(e.date)} at ${e.time}`;
}

export function eventIn(minutes: number): string {
  if (minutes <= 0) return "now";
  if (minutes < 60) return `in ${minutes} min`;
  const h = Math.round(minutes / 6) / 10;
  if (minutes < 1440) return `in ${h} hr`;
  return `in ${Math.round(minutes / 1440)} day${minutes >= 2880 ? "s" : ""}`;
}

export function daysSince(date: string | null, today: string): number | null {
  return date ? diffDays(date, today) : null;
}

export function firstName(full?: string): string | undefined {
  const f = full?.trim().split(/\s+/)[0];
  return f || undefined;
}

export function clamp(s: string, max: number): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  const sp = cut.lastIndexOf(" ");
  return `${(sp > max * 0.6 ? cut.slice(0, sp) : cut).trimEnd()}…`;
}

export const NO_DATA_HINT = "I don't see anything logged for that yet.";
