import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "../db";
import { ACTIVE_STATUSES, INTERVIEW_REACHED, PIPELINE_STATUSES } from "../constants";
import { addDays, dateFromYmd, fmtDay, ymd, ymdFromDate } from "../time";
import { getRoutineDay } from "./routine";
import { getSettings } from "./settings";

export type FollowUpItem = {
  kind: "application" | "contact";
  id: string;
  label: string;
  sub: string;
  due: string; // ymd
};

export async function getDashboard() {
  const now = new Date();
  const today = ymd(now);
  const todayDate = dateFromYmd(today);
  const since = addDays(today, -13);

  const dueApps = {
    status: { in: ACTIVE_STATUSES },
    followUpDate: { lte: todayDate },
  } satisfies Prisma.ApplicationWhereInput;
  const dueContacts = { nextFollowUp: { lte: todayDate } } satisfies Prisma.ContactWhereInput;

  const [
    total,
    pipeline,
    interviewed,
    offers,
    appliedToday,
    dueAppRows,
    dueAppCount,
    dueContactRows,
    dueContactCount,
    upcoming,
    upcomingWeek,
    grouped,
    routine,
    settings,
  ] = await Promise.all([
    prisma.application.count({ where: { status: { not: "WISHLIST" } } }),
    prisma.application.count({ where: { status: { in: PIPELINE_STATUSES } } }),
    prisma.application.count({ where: { statusEvents: { some: { status: { in: INTERVIEW_REACHED } } } } }),
    prisma.application.count({ where: { status: { in: ["OFFER", "ACCEPTED"] } } }),
    prisma.application.count({ where: { appliedDate: todayDate, status: { not: "WISHLIST" } } }),
    prisma.application.findMany({
      where: dueApps,
      orderBy: { followUpDate: "asc" },
      take: 10,
      select: { id: true, company: true, title: true, followUpDate: true },
    }),
    prisma.application.count({ where: dueApps }),
    prisma.contact.findMany({
      where: dueContacts,
      orderBy: { nextFollowUp: "asc" },
      take: 10,
      select: { id: true, name: true, company: true, nextFollowUp: true },
    }),
    prisma.contact.count({ where: dueContacts }),
    prisma.event.findMany({
      where: { startsAt: { gte: now } },
      orderBy: { startsAt: "asc" },
      take: 5,
      include: { application: { select: { id: true, company: true, title: true } } },
    }),
    prisma.event.count({ where: { startsAt: { gte: now, lt: new Date(now.getTime() + 7 * 86_400_000) } } }),
    prisma.application.groupBy({
      by: ["appliedDate"],
      where: { appliedDate: { gte: dateFromYmd(since), lte: todayDate }, status: { not: "WISHLIST" } },
      _count: { _all: true },
    }),
    getRoutineDay(today),
    getSettings(),
  ]);

  const followUps: FollowUpItem[] = [
    ...dueAppRows.flatMap((a) =>
      a.followUpDate
        ? [{ kind: "application" as const, id: a.id, label: a.company, sub: a.title, due: ymdFromDate(a.followUpDate) }]
        : [],
    ),
    ...dueContactRows.flatMap((c) =>
      c.nextFollowUp
        ? [{ kind: "contact" as const, id: c.id, label: c.name, sub: c.company ?? "Contact", due: ymdFromDate(c.nextFollowUp) }]
        : [],
    ),
  ]
    .sort((a, b) => a.due.localeCompare(b.due))
    .slice(0, 10);

  const counts = new Map<string, number>();
  for (const g of grouped) if (g.appliedDate) counts.set(ymdFromDate(g.appliedDate), g._count._all);
  const activity = Array.from({ length: 14 }, (_, i) => {
    const date = addDays(since, i);
    return { date, label: fmtDay(date), count: counts.get(date) ?? 0 };
  });

  return {
    today,
    totals: {
      total,
      pipeline,
      interviewed,
      offers,
      followUps: dueAppCount + dueContactCount,
      upcomingWeek,
    },
    goal: { done: appliedToday, target: settings.dailyApplicationGoal },
    routine,
    followUps,
    upcoming,
    activity,
  };
}
