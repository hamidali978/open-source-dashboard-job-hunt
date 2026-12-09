import "server-only";
import { prisma } from "../db";
import { INTERVIEW_REACHED, OFFER_REACHED, RESPONDED } from "../constants";
import { taskAppliesOn } from "../routine";
import {
  addDays,
  addMonths,
  dateFromYmd,
  dubaiStart,
  fmtDay,
  fmtMonth,
  startOfMonth,
  startOfWeek,
  ymd,
  ymdFromDate,
} from "../time";
import { pct } from "../utils";
import { getSettings } from "./settings";

export type ReportRange = "weekly" | "monthly";

type Bucket = { label: string; start: string; end: string };

function buildBuckets(range: ReportRange, today: string): Bucket[] {
  if (range === "weekly") {
    const monday = startOfWeek(today);
    return Array.from({ length: 8 }, (_, i) => {
      const start = addDays(monday, -7 * (7 - i));
      return { label: fmtDay(start), start, end: addDays(start, 7) };
    });
  }
  const first = startOfMonth(today);
  return Array.from({ length: 6 }, (_, i) => {
    const start = addMonths(first, -(5 - i));
    return { label: fmtMonth(start), start, end: addMonths(start, 1) };
  });
}

export async function getReport(range: ReportRange) {
  const today = ymd();
  const buckets = buildBuckets(range, today);
  const rangeStart = buckets[0]!.start;
  const rangeEnd = buckets[buckets.length - 1]!.end;
  const bucketOf = (d: string) => buckets.findIndex((b) => d >= b.start && d < b.end);

  const [apps, stageEvents, tasks, completions, pipeline, settings] = await Promise.all([
    prisma.application.findMany({
      where: {
        appliedDate: { gte: dateFromYmd(rangeStart), lt: dateFromYmd(rangeEnd) },
        status: { not: "WISHLIST" },
      },
      select: { appliedDate: true, status: true, source: true, statusEvents: { select: { status: true } } },
    }),
    prisma.applicationStatusEvent.findMany({
      where: {
        status: { in: ["INTERVIEW", "OFFER"] },
        createdAt: { gte: dubaiStart(rangeStart), lt: dubaiStart(rangeEnd) },
      },
      select: { status: true, createdAt: true },
    }),
    prisma.routineTask.findMany({ where: { active: true } }),
    prisma.routineCompletion.findMany({
      where: { date: { gte: dateFromYmd(rangeStart), lt: dateFromYmd(rangeEnd) } },
      select: { taskId: true, date: true },
    }),
    prisma.application.groupBy({ by: ["status"], _count: { _all: true } }),
    getSettings(),
  ]);

  const applications = buckets.map(() => 0);
  const interviews = buckets.map(() => 0);
  const offers = buckets.map(() => 0);

  for (const a of apps) {
    if (!a.appliedDate) continue;
    const i = bucketOf(ymdFromDate(a.appliedDate));
    if (i >= 0) applications[i]! += 1;
  }
  for (const e of stageEvents) {
    const i = bucketOf(ymd(e.createdAt));
    if (i < 0) continue;
    if (e.status === "INTERVIEW") interviews[i]! += 1;
    else offers[i]! += 1;
  }

  // Routine consistency per bucket (average of daily completion %, days with scheduled tasks only).
  const doneByDay = new Map<string, Set<string>>();
  for (const c of completions) {
    const k = ymdFromDate(c.date);
    if (!doneByDay.has(k)) doneByDay.set(k, new Set());
    doneByDay.get(k)!.add(c.taskId);
  }
  const routineSum = buckets.map(() => 0);
  const routineDays = buckets.map(() => 0);
  for (let d = rangeStart; d < rangeEnd && d <= today; d = addDays(d, 1)) {
    const i = bucketOf(d);
    if (i < 0) continue;
    const applicable = tasks.filter((t) => ymd(t.createdAt) <= d && taskAppliesOn(t, d));
    if (applicable.length === 0) continue;
    const done = applicable.filter((t) => doneByDay.get(d)?.has(t.id)).length;
    routineSum[i]! += (done / applicable.length) * 100;
    routineDays[i]! += 1;
  }
  const routine = buckets.map((_, i) => (routineDays[i]! ? Math.round(routineSum[i]! / routineDays[i]!) : 0));

  // Cohort funnel for applications submitted in the range.
  const totalApps = apps.length;
  const reachedInterview = apps.filter((a) => a.statusEvents.some((e) => INTERVIEW_REACHED.includes(e.status))).length;
  const reachedOffer = apps.filter((a) => a.statusEvents.some((e) => OFFER_REACHED.includes(e.status))).length;
  const responded = apps.filter((a) => RESPONDED.includes(a.status) || a.statusEvents.some((e) => INTERVIEW_REACHED.includes(e.status))).length;

  const sources = new Map<string, number>();
  for (const a of apps) {
    const s = a.source?.trim() || "Unspecified";
    sources.set(s, (sources.get(s) ?? 0) + 1);
  }

  const last = buckets.length - 1;
  const rangeLabel = range === "weekly" ? "week" : "month";

  return {
    range,
    rangeLabel,
    buckets: buckets.map((b, i) => ({
      label: b.label,
      applications: applications[i]!,
      interviews: interviews[i]!,
      offers: offers[i]!,
      routine: routine[i]!,
    })),
    current: { applications: applications[last]!, interviews: interviews[last]!, offers: offers[last]! },
    previous: { applications: applications[last - 1]!, interviews: interviews[last - 1]!, offers: offers[last - 1]! },
    goal: range === "weekly" ? settings.dailyApplicationGoal * 5 : null,
    funnel: {
      applied: totalApps,
      responded,
      interviewed: reachedInterview,
      offers: reachedOffer,
      responseRate: pct(responded, totalApps),
      interviewRate: pct(reachedInterview, totalApps),
      offerRate: pct(reachedOffer, reachedInterview),
    },
    routineAvg: Math.round(routine.filter((v) => v > 0).reduce((s, v) => s + v, 0) / Math.max(1, routine.filter((v) => v > 0).length)),
    pipeline: pipeline.map((p) => ({ status: p.status, count: p._count._all })),
    sources: [...sources.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6),
  };
}

export type Report = Awaited<ReturnType<typeof getReport>>;
