/**
 * Turns a pasted plan (typically written in ChatGPT: headings per day, bullets, "09:00 - task" lines,
 * simple tables) into routine tasks. Pure and deterministic; the user reviews the result before anything is saved.
 * Weekdays are 0 = Sunday … 6 = Saturday, like the rest of the app.
 */
import type { Recurrence } from "@prisma/client";
import { diffDays, isYmd, weekdayOf, ymd } from "./time";

export type PlanItem = {
  title: string;
  days: number[]; // sorted, unique, 0 = Sunday
  time: string; // "HH:mm" or ""
  /** The plan didn't say which days; every day was assumed. */
  assumed: boolean;
  /** "YYYY-MM-DD" when the day heading carried a date ("MONDAY — 7 DECEMBER"), else "". */
  date: string;
};

export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const WEEKDAYS = [1, 2, 3, 4, 5];
const MAX_ITEMS = 80;

const DAY_INDEX: Record<string, number> = {
  sun: 0, sunday: 0, mon: 1, monday: 1, tue: 2, tues: 2, tuesday: 2, wed: 3, weds: 3, wednesday: 3,
  thu: 4, thur: 4, thurs: 4, thursday: 4, fri: 5, friday: 5, sat: 6, saturday: 6,
};
const DAY = "(?:mon(?:day)?s?|tue(?:s(?:day)?)?s?|wed(?:s|nesday)?s?|thu(?:r(?:s(?:day)?)?)?s?|fri(?:day)?s?|sat(?:urday)?s?|sun(?:day)?s?)";
const DAY_RANGE = `${DAY}(?:\\s*(?:-|–|—|to|through|thru)\\s*${DAY})?`;
const DAY_LIST = `(?:(?:every|each|on)\\s+)?${DAY_RANGE}(?:\\s*(?:,|&|\\+|/|and)\\s*${DAY_RANGE})*`;
const SPECIAL = "(?:every\\s*day|everyday|each\\s*day|daily|all\\s*week|7\\s*days(?:\\s*a\\s*week)?|weekdays?|working\\s*days|business\\s*days|weekends?)";
const START_DAYS = new RegExp(`^(?:${SPECIAL}|${DAY_LIST})(?![a-z])`, "i");
const ANY_DAY = new RegExp(`\\b${DAY}\\b`, "gi");

function dayOf(token: string): number | undefined {
  const t = token.toLowerCase().replace(/s$/, "").replace(/^(tue)$/, "tue");
  return DAY_INDEX[t] ?? DAY_INDEX[token.toLowerCase()];
}

function expandRange(a: number, b: number): number[] {
  const out = [a];
  for (let d = a; d !== b && out.length < 8; ) {
    d = (d + 1) % 7;
    out.push(d);
  }
  return out;
}

/** Days named in a string such as "Mon, Wed & Fri", "Monday to Friday", "weekends", "daily". */
function daysFromExpr(expr: string): number[] {
  const e = expr.toLowerCase();
  if (/every\s*day|everyday|each\s*day|daily|all\s*week|7\s*days/.test(e)) return ALL_DAYS;
  if (/weekdays?|working\s*days|business\s*days/.test(e)) return WEEKDAYS;
  if (/weekends?/.test(e)) return [0, 6];
  const set = new Set<number>();
  // Ranges first ("Mon-Fri"), then lone names.
  const rangeRe = new RegExp(`(${DAY})\\s*(?:-|–|—|to|through|thru)\\s*(${DAY})`, "gi");
  let rest = e;
  for (const m of e.matchAll(rangeRe)) {
    const a = dayOf(m[1]!);
    const b = dayOf(m[2]!);
    if (a !== undefined && b !== undefined) expandRange(a, b).forEach((d) => set.add(d));
  }
  rest = rest.replace(rangeRe, " ");
  for (const m of rest.matchAll(ANY_DAY)) {
    const d = dayOf(m[0]);
    if (d !== undefined) set.add(d);
  }
  return [...set].sort((a, b) => a - b);
}

/** Weekdays mentioned anywhere in free text (used for questions like "what's on Monday?"). */
export function findDays(text: string): number[] {
  const set = new Set<number>();
  for (const m of text.matchAll(ANY_DAY)) {
    const d = dayOf(m[0]);
    if (d !== undefined) set.add(d);
  }
  return [...set].sort((a, b) => a - b);
}

export function daysToRecurrence(days: number[]): { recurrence: Recurrence; daysOfWeek: number[] } {
  const d = [...new Set(days)].sort((a, b) => a - b);
  if (d.length === 7) return { recurrence: "DAILY", daysOfWeek: [] };
  if (d.length === 5 && d.join() === WEEKDAYS.join()) return { recurrence: "WEEKDAYS", daysOfWeek: [] };
  return { recurrence: "CUSTOM", daysOfWeek: d };
}

// ---------- times ----------

const to24 = (h: number, m: number, mer?: string): string | null => {
  const ap = mer?.toLowerCase().replace(/\./g, "");
  if (ap === "pm" && h < 12) h += 12;
  if (ap === "am" && h === 12) h = 0;
  if (h > 23 || m > 59) return null;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};

const RANGE_TIME = /(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?\s*(?:-|–|—|to)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?/i;
const SINGLE_TIME = /(\d{1,2}):(\d{2})\s*(am|pm|a\.m\.|p\.m\.)?|(\d{1,2})\s*(am|pm|a\.m\.|p\.m\.)/i;

/** Remove a matched time (and a connector word right before it, as in "Meet at 10:30 with Sara") from the text. */
function cutTime(text: string, matched: string): string {
  const i = text.indexOf(matched);
  if (i < 0) return text;
  const before = text.slice(0, i).replace(/(?:^|\s)(?:at|by|around|from|@)\s*$/i, " ");
  return `${before} ${text.slice(i + matched.length)}`;
}

/** Start time found in the text (24h "HH:mm"), and the text with that time removed. */
export function extractTime(text: string): { time: string; rest: string } {
  const r = RANGE_TIME.exec(text);
  if (r && (r[5] || r[6])) {
    const sh = Number(r[1]);
    const eh = Number(r[4]);
    let mer = r[3];
    if (!mer && r[6]) {
      const endPm = /p/i.test(r[6]);
      const start12 = sh % 12;
      const end12 = eh % 12;
      mer = start12 > end12 ? (endPm ? "am" : "pm") : r[6];
    }
    const t = to24(sh, Number(r[2] ?? 0), mer);
    if (t) return { time: t, rest: cutTime(text, r[0]) };
  }
  const s = SINGLE_TIME.exec(text);
  if (s) {
    const t = s[1] ? to24(Number(s[1]), Number(s[2]), s[3]) : to24(Number(s[4]), 0, s[5]);
    if (t) return { time: t, rest: cutTime(text, s[0]) };
  }
  return { time: "", rest: text };
}

// ---------- dates in day headings ("MONDAY — 7 DECEMBER", "Tue, Dec 8th 2026") ----------

const MONTHS = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const DAY_FIRST = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTHS})\\b\\.?(?:,?\\s+(\\d{4}))?`, "i");
const MONTH_FIRST = new RegExp(`\\b(${MONTHS})\\b\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4}))?`, "i");

const monthNo = (name: string) => ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(name.slice(0, 3).toLowerCase()) + 1;

/**
 * A calendar date written next to a weekday. Without a year, the year is the one (last, this or next) in which that
 * date really falls on the named weekday, within six months of `today`. Returns "" when the date doesn't fit the weekday.
 */
function dateFromHeading(text: string, weekday: number, today: string): string {
  let day: number, month: number, year: number | undefined;
  const a = DAY_FIRST.exec(text);
  const b = a ? null : MONTH_FIRST.exec(text);
  if (a) [day, month, year] = [Number(a[1]), monthNo(a[2]!), a[3] ? Number(a[3]) : undefined];
  else if (b) [day, month, year] = [Number(b[2]), monthNo(b[1]!), b[3] ? Number(b[3]) : undefined];
  else return "";
  const make = (y: number) => {
    const s = `${y}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return isYmd(s) ? s : "";
  };
  const thisYear = Number(today.slice(0, 4));
  const candidates = (year ? [year] : [thisYear - 1, thisYear, thisYear + 1])
    .map(make)
    .filter((s) => s && weekdayOf(s) === weekday && (year !== undefined || Math.abs(diffDays(s, today)) <= 183)); // an inferred date a year away is a coincidence
  candidates.sort((x, y) => Math.abs(diffDays(x, today)) - Math.abs(diffDays(y, today)));
  return candidates[0] ?? "";
}

// ---------- line handling ----------

type Line = {
  text: string;
  heading: boolean; // markdown # heading or a fully bold line
  bullet: boolean; // bullet / numbered / checkbox / table row
  table: boolean;
};

const TIME_OF_DAY = /\b(morning|afternoon|evening|night|noon|lunch|midday|breakfast|dinner)\b/i;
const STARTS_WITH_TIME = /^\d{1,2}(:\d{2})?\s*(am|pm|a\.m\.|p\.m\.)?\s*(?:-|–|—|to|:)?\s/i;
const SKIP_SECTION = /^(notes?|tips?|goals?|objectives?|summary|overview|principles|rules|resources|why|kpis?|metrics|tracking|weekly review|review|reflection|reminders?|important|assumptions|how to use|next steps|conclusion|disclaimer|targets?|quotas?|success criteria|milestones|budget|expenses)\b/i;

function stripInline(s: string): string {
  return s
    .replace(/\[(?: |x|X)?\]\s*/g, "")
    .replace(/\*\*|__|`/g, "")
    .replace(/(^|\s)[*_](\S[^*_]*?)[*_](?=\s|$)/g, "$1$2")
    .replace(/^[\p{Extended_Pictographic}️‍\s]+/u, "")
    .replace(/\s+/g, " ")
    .trim();
}

function toLines(src: string): Line[] {
  const out: Line[] = [];
  for (const raw of src.replace(/\r\n?/g, "\n").split("\n")) {
    const trimmed = raw.trim();
    if (!trimmed || /^[-*_=]{3,}$/.test(trimmed)) continue;

    if (trimmed.startsWith("|")) {
      const cells = trimmed.split("|").map((c) => stripInline(c)).filter(Boolean);
      if (!cells.length || cells.every((c) => /^:?-{2,}:?$/.test(c))) continue;
      const joined = cells.join(" ").toLowerCase();
      if (/^(time|day|days|task|activity|when|block|slot)\b/.test(cells[0]!.toLowerCase()) && !/\d/.test(joined)) continue; // header row
      out.push({ text: cells.join(" - "), heading: false, bullet: true, table: true });
      continue;
    }

    const hashes = /^#{1,6}\s+/.test(trimmed);
    let t = trimmed.replace(/^#{1,6}\s+/, "");
    const bold = /^(\*\*|__)(.+?)\1:?$/.test(t);
    const bullet = /^([-*•–]|\d+[.)])\s+/.test(t) || /^\[(?: |x|X)\]/.test(t);
    t = t.replace(/^([-*•–]|\d+[.)])\s+/, "");
    const text = stripInline(t);
    if (text) out.push({ text, heading: hashes || bold, bullet, table: false });
  }
  return out;
}

const clean = (s: string) =>
  s
    .replace(/^[\s\-–—:|.,;)(]+/, "")
    .replace(/[\s\-–—:|,;(.]+$/, "")
    .replace(/\s+/g, " ")
    .replace(/\s+(?:at|by|around|from|until|till|before|after|@)$/i, "") // left behind when the time is removed: "Gym at 18:00"
    .replace(/^(?:at|@)\s+/i, "")
    .trim();

/** Parse a plan into reviewable routine items. Never throws. */
export function parsePlanText(src: string, today: string = ymd()): PlanItem[] {
  const lines = toLines(src.slice(0, 60_000));
  const items: PlanItem[] = [];
  const seen = new Set<string>();
  let ctxDays: number[] | null = null;
  let ctxDate = "";
  let skip = false;
  let sawDay = false; // a day heading has been seen
  let timed = 0; // tasks with a time so far

  /** Does the list that follows line `i` contain any times? */
  const sectionHasTime = (i: number): boolean => {
    for (let j = i + 1; j < lines.length; j++) {
      const l = lines[j]!;
      const timeStart = STARTS_WITH_TIME.test(l.text) && !!extractTime(l.text).time;
      if (l.heading || (!l.bullet && START_DAYS.test(l.text)) || !(l.bullet || timeStart)) break;
      if (extractTime(l.text).time) return true;
    }
    return false;
  };

  const push = (rawTitle: string, days: number[] | null, ownTime?: string, date = "") => {
    const { time, rest } = extractTime(rawTitle);
    const title = clean(rest).slice(0, 160);
    if (title.length < 3 || !/[a-z]/i.test(title) || items.length >= MAX_ITEMS) return;
    const d = days ?? ALL_DAYS;
    const t = ownTime || time;
    const key = `${title.toLowerCase()}|${d.join()}|${t}|${date}`;
    if (seen.has(key)) return;
    seen.add(key);
    if (t) timed++;
    items.push({ title, days: d, time: t, assumed: days === null, date });
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const text = line.text;
    const next = lines[i + 1];
    const nextIsItem = !!next && (next.bullet || /^\d{1,2}(:\d{2})?\s*(am|pm)?\b/i.test(next.text) && !!extractTime(next.text).time);

    // 1) Lines that start with a day expression: a section heading or a task for those days.
    const dm = START_DAYS.exec(text);
    if (dm) {
      const days = daysFromExpr(dm[0]);
      const rest = clean(text.slice(dm[0].length));
      const asHeading = line.heading || !rest || (!line.bullet && /^\(.*\)$/.test(rest)) || (!line.bullet && nextIsItem);
      if (days.length && asHeading) {
        ctxDays = days;
        ctxDate = days.length === 1 ? dateFromHeading(text, days[0]!, today) : "";
        skip = false;
        sawDay = true;
        continue;
      }
      if (days.length && rest && !skip) {
        push(rest, days, undefined, days.length === 1 ? dateFromHeading(text, days[0]!, today) : "");
        continue;
      }
    }

    // 2) Other headings and "Something:" lines open a section (and may close an ignorable one).
    const startsWithTime = STARTS_WITH_TIME.test(text) && !!extractTime(text).time;
    const sectionLike =
      line.heading || (/:$/.test(text) && !extractTime(text).time) || (line.bullet && /:$/.test(text)) || (!line.bullet && !startsWithTime && nextIsItem);
    if (sectionLike) {
      // Once the days of the schedule have been read, a list without times that follows (e.g. "WEEKLY TARGETS")
      // is a summary, not part of the schedule.
      skip = SKIP_SECTION.test(text) || (sawDay && timed > 0 && !TIME_OF_DAY.test(text) && !sectionHasTime(i));
      continue;
    }
    if (skip) continue;

    // 3) Tasks: bullets, table rows, or lines that start with a time.
    if (line.bullet || startsWithTime) {
      // "Mon/Wed/Fri 18:00 - Gym" inside a table or bullet: leading days apply to this task only.
      const inline = START_DAYS.exec(text);
      if (inline) {
        const d = daysFromExpr(inline[0]);
        if (d.length) {
          push(text.slice(inline[0].length), d);
          continue;
        }
      }
      push(text, ctxDays, undefined, ctxDate);
    }
  }
  return items;
}
