import "server-only";
import { prisma } from "../db";
import { ACTIVE_STATUSES } from "../constants";
import { addMonths, dateFromYmd, dubaiStart, startOfMonth, ymd, ymdFromDate } from "../time";

const withApp = { application: { select: { id: true, company: true, title: true } } } as const;

export async function getUpcomingEvents(limit = 6) {
  return prisma.event.findMany({
    where: { startsAt: { gte: new Date() } },
    orderBy: { startsAt: "asc" },
    take: limit,
    include: withApp,
  });
}

export type EventRow = Awaited<ReturnType<typeof getUpcomingEvents>>[number];

export async function countEventsNextDays(days = 7): Promise<number> {
  const now = new Date();
  return prisma.event.count({ where: { startsAt: { gte: now, lt: new Date(now.getTime() + days * 86_400_000) } } });
}

export type CalendarFollowUp = { kind: "application" | "contact"; id: string; label: string; sub: string };

/** Everything that lands in a given Dubai month: events + follow-ups. */
export async function getCalendarMonth(month: string) {
  const first = startOfMonth(`${month}-01`);
  const next = addMonths(first, 1);
  const [events, apps, contacts] = await Promise.all([
    prisma.event.findMany({
      where: { startsAt: { gte: dubaiStart(first), lt: dubaiStart(next) } },
      orderBy: { startsAt: "asc" },
      include: withApp,
    }),
    prisma.application.findMany({
      where: {
        status: { in: ACTIVE_STATUSES },
        followUpDate: { gte: dateFromYmd(first), lt: dateFromYmd(next) },
      },
      select: { id: true, company: true, title: true, followUpDate: true },
    }),
    prisma.contact.findMany({
      where: { nextFollowUp: { gte: dateFromYmd(first), lt: dateFromYmd(next) } },
      select: { id: true, name: true, company: true, nextFollowUp: true },
    }),
  ]);

  const followUps = new Map<string, CalendarFollowUp[]>();
  const push = (day: string, f: CalendarFollowUp) => followUps.set(day, [...(followUps.get(day) ?? []), f]);
  for (const a of apps) {
    if (a.followUpDate) push(ymdFromDate(a.followUpDate), { kind: "application", id: a.id, label: a.company, sub: a.title });
  }
  for (const c of contacts) {
    if (c.nextFollowUp) push(ymdFromDate(c.nextFollowUp), { kind: "contact", id: c.id, label: c.name, sub: c.company ?? "Contact" });
  }

  const eventsByDay = new Map<string, EventRow[]>();
  for (const e of events) {
    const k = ymd(e.startsAt);
    eventsByDay.set(k, [...(eventsByDay.get(k) ?? []), e]);
  }
  return { first, eventsByDay, followUps, today: ymd(), prev: addMonths(first, -1).slice(0, 7), next: next.slice(0, 7) };
}
