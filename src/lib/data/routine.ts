import "server-only";
import { prisma } from "../db";
import { taskAppliesOn } from "../routine";
import { addDays, dateFromYmd, dubaiStart, fmtDay, ymd, ymdFromDate } from "../time";

export type RoutineItem = {
  id: string;
  title: string;
  notes: string | null;
  remindAt: string | null;
  done: boolean;
};

/** Checklist for a single Dubai date. */
export async function getRoutineDay(date: string): Promise<{ items: RoutineItem[]; done: number; total: number }> {
  const [tasks, completions] = await Promise.all([
    prisma.routineTask.findMany({
      where: { active: true, createdAt: { lt: dubaiStart(addDays(date, 1)) } },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    prisma.routineCompletion.findMany({ where: { date: dateFromYmd(date) }, select: { taskId: true } }),
  ]);
  const doneIds = new Set(completions.map((c) => c.taskId));
  const items = tasks
    .filter((t) => taskAppliesOn(t, date))
    .map((t) => ({ id: t.id, title: t.title, notes: t.notes, remindAt: t.remindAt, done: doneIds.has(t.id) }));
  return { items, done: items.filter((i) => i.done).length, total: items.length };
}

export async function listAllTasks() {
  return prisma.routineTask.findMany({ orderBy: [{ active: "desc" }, { sortOrder: "asc" }, { createdAt: "asc" }] });
}

export type RoutineTaskRow = Awaited<ReturnType<typeof listAllTasks>>[number];

export type RoutineHistoryDay = { date: string; label: string; done: number; total: number; pct: number };

/** Completion per day for the last `days` days (including today). */
export async function getRoutineHistory(days = 14): Promise<{ days: RoutineHistoryDay[]; streak: number }> {
  const today = ymd();
  const start = addDays(today, -(days - 1));
  const [tasks, completions] = await Promise.all([
    prisma.routineTask.findMany({ where: { active: true } }),
    prisma.routineCompletion.findMany({
      where: { date: { gte: dateFromYmd(start), lte: dateFromYmd(today) } },
      select: { date: true, taskId: true },
    }),
  ]);
  const byDay = new Map<string, Set<string>>();
  for (const c of completions) {
    const k = ymdFromDate(c.date);
    if (!byDay.has(k)) byDay.set(k, new Set());
    byDay.get(k)!.add(c.taskId);
  }
  const out: RoutineHistoryDay[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(start, i);
    const applicable = tasks.filter((t) => ymd(t.createdAt) <= date && taskAppliesOn(t, date));
    const doneSet = byDay.get(date) ?? new Set<string>();
    const done = applicable.filter((t) => doneSet.has(t.id)).length;
    out.push({
      date,
      label: fmtDay(date),
      done,
      total: applicable.length,
      pct: applicable.length ? Math.round((done / applicable.length) * 100) : 0,
    });
  }

  // Streak: consecutive days with >= 50% done, ending today (or yesterday if today is still open).
  let streak = 0;
  let i = out.length - 1;
  const last = out[i];
  if (last && (last.total === 0 || last.pct < 50)) i -= 1;
  for (; i >= 0; i--) {
    const d = out[i]!;
    if (d.total === 0) continue; // no tasks scheduled: neither extends nor breaks
    if (d.pct >= 50) streak += 1;
    else break;
  }
  return { days: out, streak };
}
