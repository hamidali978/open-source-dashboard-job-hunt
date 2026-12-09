/**
 * All date logic is pinned to Asia/Dubai (UTC+4, no DST).
 *
 * Conventions:
 *  - "ymd"  = calendar date string "YYYY-MM-DD" in Dubai. Stored as UTC-midnight DateTime values.
 *  - Instants (meetings, interactions) are stored as UTC timestamps.
 *  - Never use local-machine time zone; always go through these helpers.
 */
export const TZ = "Asia/Dubai";
const OFFSET = "+04:00";

const ymdFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const hmFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Current (or given) instant as a Dubai calendar date. */
export function ymd(d: Date = new Date()): string {
  return ymdFmt.format(d);
}

/** Current (or given) instant as Dubai "HH:mm". */
export function hm(d: Date = new Date()): string {
  return hmFmt.format(d);
}

export function isYmd(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** ymd -> Date for date-only fields (UTC midnight). */
export function dateFromYmd(s: string): Date {
  return new Date(`${s}T00:00:00.000Z`);
}

/** Date-only value -> ymd. */
export function ymdFromDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Instant of Dubai midnight at the start of the given ymd. */
export function dubaiStart(s: string): Date {
  return new Date(`${s}T00:00:00${OFFSET}`);
}

/** "YYYY-MM-DDTHH:mm" (datetime-local input, Dubai wall time) -> instant. */
export function fromLocalInput(s: string): Date {
  return new Date(`${s}:00${OFFSET}`);
}

/** instant -> "YYYY-MM-DDTHH:mm" in Dubai wall time (for datetime-local inputs). */
export function toLocalInput(d: Date): string {
  return `${ymd(d)}T${hm(d)}`;
}

export function addDays(s: string, n: number): string {
  const d = new Date(`${s}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function addMonths(s: string, n: number): string {
  const d = new Date(`${s.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 10);
}

/** 0 = Sunday … 6 = Saturday */
export function weekdayOf(s: string): number {
  return new Date(`${s}T00:00:00Z`).getUTCDay();
}

/** Monday of the week containing `s`. */
export function startOfWeek(s: string): string {
  return addDays(s, -((weekdayOf(s) + 6) % 7));
}

export function startOfMonth(s: string): string {
  return `${s.slice(0, 7)}-01`;
}

export function daysInMonth(s: string): number {
  const [y, m] = s.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function diffDays(a: string, b: string): number {
  return Math.round(
    (new Date(`${b}T00:00:00Z`).getTime() - new Date(`${a}T00:00:00Z`).getTime()) / 86_400_000,
  );
}

/** Dubai hh:mm "HH:mm" validity. */
export function isHm(s: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
}

// ---------- Formatting ----------

const utc = "UTC" as const;

function fmtYmd(s: string, opts: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("en-GB", { ...opts, timeZone: utc }).format(new Date(`${s}T00:00:00Z`));
}

/** "Tue, 1 Dec 2026" */
export function fmtDate(s: string): string {
  return fmtYmd(s, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

/** "1 Dec" */
export function fmtDay(s: string): string {
  return fmtYmd(s, { day: "numeric", month: "short" });
}

/** "Dec 2026" */
export function fmtMonth(s: string): string {
  return fmtYmd(s, { month: "short", year: "numeric" });
}

/** "December 2026" */
export function fmtMonthLong(s: string): string {
  return fmtYmd(s, { month: "long", year: "numeric" });
}

/** "Tue, 1 Dec · 14:30" in Dubai. */
export function fmtDateTime(d: Date): string {
  const date = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(d);
  return `${date} · ${hm(d)}`;
}

/** "Today", "Tomorrow", "Yesterday", "in 4 days", "3 days overdue". */
export function relativeDay(s: string, today: string = ymd()): string {
  const n = diffDays(today, s);
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  if (n === -1) return "Yesterday";
  return n > 0 ? `in ${n} days` : `${-n} days overdue`;
}
