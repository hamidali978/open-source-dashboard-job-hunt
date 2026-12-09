import type { Recurrence } from "@prisma/client";
import { WEEKDAY_FULL } from "./constants";
import { taskAppliesOn } from "./routine";
import { addDays, startOfWeek, weekdayOf } from "./time";

export type WeekTask = {
  title: string;
  active: boolean;
  recurrence: Recurrence;
  daysOfWeek: number[];
  onceDate: Date | null;
  remindAt: string | null;
  sortOrder: number;
};

export type WeekDay = { date: string; weekday: number; name: string; isToday: boolean; tasks: { title: string; at: string | null }[] };

const countIn = (tasks: WeekTask[], from: string, days: number) =>
  Array.from({ length: days }, (_, i) => addDays(from, i)).reduce((n, d) => n + tasks.filter((t) => t.active && taskAppliesOn(t, d)).length, 0);

/**
 * The Monday of the week to show by default: this week, unless nothing is left in it (from today on) and the
 * next week has tasks, e.g. on a Sunday with a plan that starts Monday.
 */
export function defaultWeekStart(tasks: WeekTask[], today: string): string {
  const start = startOfWeek(today);
  const next = addDays(start, 7);
  const leftThisWeek = countIn(tasks, today, 7 - ((weekdayOf(today) + 6) % 7));
  return leftThisWeek === 0 && countIn(tasks, next, 7) > 0 ? next : start;
}

/** Mon–Sun of the week starting `start` (default: the week containing `today`), with the active tasks scheduled on each day. */
export function buildWeek(tasks: WeekTask[], today: string, start: string = startOfWeek(today)): WeekDay[] {
  const active = tasks.filter((t) => t.active);
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i);
    const dayTasks = active
      .filter((t) => taskAppliesOn(t, date))
      .sort((a, b) => (a.remindAt ?? "99:99").localeCompare(b.remindAt ?? "99:99") || a.sortOrder - b.sortOrder)
      .map((t) => ({ title: t.title, at: t.remindAt }));
    const weekday = weekdayOf(date);
    return { date, weekday, name: WEEKDAY_FULL[weekday] ?? "", isToday: date === today, tasks: dayTasks };
  });
}
