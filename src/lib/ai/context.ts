import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "../db";
import { ACTIVE_STATUSES, INTERVIEW_REACHED, SINGLETON_ID } from "../constants";
import { pageNullsLast } from "../data/paginate";
import { getRoutineDay, getRoutineHistory, listAllTasks } from "../data/routine";
import { getLatestPlan } from "../data/plan";
import { buildWeek, defaultWeekStart } from "../week";
import { getSettings } from "../data/settings";
import { dateFromYmd, hm, ymd, ymdFromDate } from "../time";
import type { CareerContext, CtxEvent } from "./types";

const clip = (s: string | null | undefined, n: number): string | null => {
  const t = s?.trim();
  if (!t) return null;
  return t.length > n ? `${t.slice(0, n)}…` : t;
};

/**
 * Read-only snapshot of the dashboard, shaped for a provider.
 * Deliberately excludes contact emails/phones, URLs and credentials; bounded in size so it
 * stays cheap to send to an LLM.
 */
export async function buildCareerContext(): Promise<CareerContext> {
  const now = new Date();
  const today = ymd(now);
  const todayDate = dateFromYmd(today);
  const horizon = new Date(now.getTime() + 14 * 86_400_000);
  const lookback = new Date(now.getTime() - 14 * 86_400_000);

  const [
    profile,
    grouped,
    interviewed,
    appliedToday,
    apps,
    dueApps,
    dueContacts,
    upcoming,
    recent,
    companies,
    contacts,
    routineDay,
    routineHistory,
    settings,
    allTasks,
    latestPlan,
  ] = await Promise.all([
    prisma.profile.findUnique({ where: { id: SINGLETON_ID } }),
    prisma.application.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.application.count({ where: { statusEvents: { some: { status: { in: INTERVIEW_REACHED } } } } }),
    prisma.application.count({ where: { appliedDate: todayDate, status: { not: "WISHLIST" } } }),
    prisma.application.findMany({
      orderBy: { updatedAt: "desc" },
      take: 40,
      include: { statusEvents: { orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true } } },
    }),
    prisma.application.findMany({
      where: { status: { in: ACTIVE_STATUSES }, followUpDate: { lte: todayDate } },
      orderBy: { followUpDate: "asc" },
      take: 15,
      select: { company: true, title: true, followUpDate: true },
    }),
    prisma.contact.findMany({
      where: { nextFollowUp: { lte: todayDate } },
      orderBy: { nextFollowUp: "asc" },
      take: 15,
      select: { name: true, company: true, nextFollowUp: true },
    }),
    prisma.event.findMany({
      where: { startsAt: { gte: now, lt: horizon } },
      orderBy: { startsAt: "asc" },
      take: 15,
      include: { application: { select: { company: true, title: true } } },
    }),
    prisma.event.findMany({
      where: { startsAt: { gte: lookback, lt: now } },
      orderBy: { startsAt: "desc" },
      take: 6,
      include: { application: { select: { company: true, title: true } } },
    }),
    prisma.company.findMany({
      orderBy: [{ priorityRank: "desc" }, { name: "asc" }],
      take: 25,
      include: { _count: { select: { applications: true } } },
    }),
    pageNullsLast({
      where: {} as Prisma.ContactWhereInput,
      field: "nextFollowUp",
      skip: 0,
      take: 30,
      find: (where, skip, take) =>
        prisma.contact.findMany({
          where,
          orderBy: [{ nextFollowUp: "asc" }, { name: "asc" }],
          skip,
          take,
          select: {
            name: true,
            role: true,
            company: true,
            type: true,
            connectionStatus: true,
            nextFollowUp: true,
            lastContactedAt: true,
          },
        }),
      count: (where) => prisma.contact.count({ where }),
    }).then((r) => r.rows),
    getRoutineDay(today),
    getRoutineHistory(7),
    getSettings(),
    listAllTasks(),
    getLatestPlan(),
  ]);

  const byStatus: Record<string, number> = {};
  for (const g of grouped) byStatus[g.status] = g._count._all;
  const count = (...s: string[]) => s.reduce((n, k) => n + (byStatus[k] ?? 0), 0);

  const toEvent = (e: (typeof upcoming)[number]): CtxEvent => ({
    title: e.title,
    type: e.type,
    date: ymd(e.startsAt),
    time: hm(e.startsAt),
    minutesUntil: Math.round((e.startsAt.getTime() - now.getTime()) / 60_000),
    company: e.application?.company ?? null,
    role: e.application?.title ?? null,
    location: clip(e.location, 120),
    notes: clip(e.notes, 300),
  });

  return {
    today,
    nowHm: hm(now),
    profile: profile
      ? {
          fullName: profile.fullName,
          headline: profile.headline,
          summary: profile.summary,
          skills: profile.skills,
          yearsExperience: profile.yearsExperience,
          targetRoles: profile.targetRoles,
          currentLocation: profile.currentLocation,
          visaStatus: profile.visaStatus,
          expectedSalary: profile.expectedSalary,
          resumeText: profile.resumeText,
        }
      : null,
    goal: { appliedToday, target: settings.dailyApplicationGoal },
    totals: {
      total: Object.entries(byStatus).reduce((n, [k, v]) => (k === "WISHLIST" ? n : n + v), 0),
      pipeline: count("APPLIED", "SCREENING", "INTERVIEW", "OFFER"),
      interviewed,
      offers: count("OFFER", "ACCEPTED"),
      wishlist: count("WISHLIST"),
      byStatus,
    },
    applications: apps.map((a) => ({
      company: a.company,
      title: a.title,
      status: a.status,
      location: a.location,
      salary: a.salary,
      source: a.source,
      appliedDate: a.appliedDate ? ymdFromDate(a.appliedDate) : null,
      followUpDate: a.followUpDate ? ymdFromDate(a.followUpDate) : null,
      lastStatusChange: a.statusEvents[0] ? ymd(a.statusEvents[0].createdAt) : null,
      recruiterName: a.recruiterName,
      notes: clip(a.notes, 250),
    })),
    followUps: [
      ...dueApps.flatMap((a) =>
        a.followUpDate
          ? [{ kind: "application" as const, label: a.company, sub: a.title, due: ymdFromDate(a.followUpDate) }]
          : [],
      ),
      ...dueContacts.flatMap((c) =>
        c.nextFollowUp
          ? [{ kind: "contact" as const, label: c.name, sub: c.company ?? "Contact", due: ymdFromDate(c.nextFollowUp) }]
          : [],
      ),
    ].sort((a, b) => a.due.localeCompare(b.due)),
    events: upcoming.map(toEvent),
    recentEvents: recent.map(toEvent),
    companies: companies.map((c) => ({
      name: c.name,
      priority: c.priority,
      industry: c.industry,
      location: c.location,
      applications: c._count.applications,
      notes: clip(c.notes, 300),
    })),
    contacts: contacts.map((c) => ({
      name: c.name,
      role: c.role,
      company: c.company,
      type: c.type,
      connectionStatus: c.connectionStatus,
      nextFollowUp: c.nextFollowUp ? ymdFromDate(c.nextFollowUp) : null,
      lastContactedAt: c.lastContactedAt ? ymd(c.lastContactedAt) : null,
    })),
    routine: {
      done: routineDay.done,
      total: routineDay.total,
      pending: routineDay.items.filter((i) => !i.done).map((i) => ({ title: i.title, remindAt: i.remindAt })),
      last7: routineHistory.days.slice(-7).map((d) => ({ date: d.date, pct: d.pct })),
      streak: routineHistory.streak,
    },
    routineWeek: buildWeek(allTasks, today, defaultWeekStart(allTasks, today)).map((d) => ({ day: d.name, date: d.date, tasks: d.tasks })),
    routinePlan: latestPlan
      ? { title: latestPlan.title, savedOn: ymd(latestPlan.createdAt), taskCount: latestPlan.taskCount, text: latestPlan.sourceText.slice(0, 6000) }
      : null,
  };
}
