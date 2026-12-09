import "server-only";
import { prisma } from "../db";
import { ACTIVE_STATUSES } from "../constants";
import { taskAppliesOn } from "../routine";
import { dateFromYmd, hm, ymd } from "../time";
import { pluralize } from "../utils";
import { getSettings } from "./settings";

export type ReminderItem = {
  key: string;
  kind: "meeting" | "followup" | "routine";
  title: string;
  body: string;
  href: string;
};

const toMin = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));

function leadLabel(mins: number): string {
  if (mins >= 1440) return `${Math.round(mins / 1440)} day`;
  if (mins >= 60) return `${Math.round((mins / 60) * 10) / 10} hr`;
  return `${mins} min`;
}

/** Everything that should currently alert the user. Clients dedupe by `key`. */
export async function getDueReminders() {
  const settings = await getSettings();
  const now = new Date();
  const today = ymd(now);
  const nowHm = hm(now);
  const todayDate = dateFromYmd(today);
  const items: ReminderItem[] = [];

  // --- Meetings: fire the most specific lead-time already crossed ---
  const offsets = [...settings.meetingReminderMinutes].sort((a, b) => b - a);
  const horizon = offsets[0] ?? 0;
  const events = await prisma.event.findMany({
    where: {
      startsAt: {
        gte: new Date(now.getTime() - 10 * 60_000),
        lte: new Date(now.getTime() + horizon * 60_000),
      },
    },
    orderBy: { startsAt: "asc" },
    include: { application: { select: { company: true } } },
  });
  for (const e of events) {
    const minsLeft = Math.ceil((e.startsAt.getTime() - now.getTime()) / 60_000);
    let offset: number | null = null;
    if (minsLeft <= 0) offset = 0;
    else {
      const crossed = offsets.filter((o) => o >= minsLeft);
      if (crossed.length) offset = Math.min(...crossed);
    }
    if (offset === null) continue;
    const where = [e.application?.company, e.location].filter(Boolean).join(" · ");
    items.push({
      key: `event:${e.id}:${e.startsAt.getTime()}:${offset}`,
      kind: "meeting",
      title: offset === 0 ? `Starting now: ${e.title}` : `${e.title} in ${leadLabel(minsLeft)}`,
      body: `${hm(e.startsAt)} Dubai${where ? ` · ${where}` : ""}`,
      href: `/calendar?m=${today.slice(0, 7)}&d=${ymd(e.startsAt)}`,
    });
  }

  // --- Follow-ups: one daily digest after the configured time ---
  if (nowHm >= settings.followUpReminderTime) {
    const dueApps = { status: { in: ACTIVE_STATUSES }, followUpDate: { lte: todayDate } };
    const dueContacts = { nextFollowUp: { lte: todayDate } };
    const [apps, appCount, overdueApps, contacts, contactCount, overdueContacts] = await Promise.all([
      prisma.application.findMany({ where: dueApps, orderBy: { followUpDate: "asc" }, take: 3, select: { company: true } }),
      prisma.application.count({ where: dueApps }),
      prisma.application.count({ where: { ...dueApps, followUpDate: { lt: todayDate } } }),
      prisma.contact.findMany({ where: dueContacts, orderBy: { nextFollowUp: "asc" }, take: 3, select: { name: true } }),
      prisma.contact.count({ where: dueContacts }),
      prisma.contact.count({ where: { nextFollowUp: { lt: todayDate } } }),
    ]);
    const total = appCount + contactCount;
    if (total > 0) {
      const overdue = overdueApps + overdueContacts;
      const names = [...apps.map((a) => a.company), ...contacts.map((c) => c.name)].slice(0, 3).join(", ");
      items.push({
        key: `followups:${today}`,
        kind: "followup",
        title: `${pluralize(total, "follow-up")} due`,
        body: `${overdue > 0 ? `${overdue} overdue · ` : ""}${names}${total > 3 ? "…" : ""}`,
        href: appCount > 0 ? "/applications?due=1&sort=followup" : "/contacts?due=1",
      });
    }
  }

  // --- Routine: tasks with a reminder time reached in the last 2 hours and not yet done ---
  const withTime = await prisma.routineTask.findMany({ where: { active: true, remindAt: { not: null } } });
  const candidates = withTime.filter(
    (t) =>
      t.remindAt &&
      t.remindAt <= nowHm &&
      toMin(nowHm) - toMin(t.remindAt) <= 120 &&
      t.createdAt <= now &&
      taskAppliesOn(t, today),
  );
  if (candidates.length) {
    const done = await prisma.routineCompletion.findMany({
      where: { date: todayDate, taskId: { in: candidates.map((t) => t.id) } },
      select: { taskId: true },
    });
    const doneIds = new Set(done.map((d) => d.taskId));
    for (const t of candidates) {
      if (doneIds.has(t.id)) continue;
      items.push({
        key: `routine:${t.id}:${today}`,
        kind: "routine",
        title: t.title,
        body: `Daily routine · scheduled ${t.remindAt}`,
        href: "/routine",
      });
    }
  }

  return {
    items,
    notificationsEnabled: settings.notificationsEnabled,
    soundEnabled: settings.soundEnabled,
  };
}
