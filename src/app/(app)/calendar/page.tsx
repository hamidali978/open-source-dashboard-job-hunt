import type { Metadata } from "next";
import { Briefcase, CalendarDays, ChevronLeft, ChevronRight, MapPin, Pencil, Plus, UserRound } from "lucide-react";
import Link from "next/link";
import { deleteEvent } from "@/actions/events";
import { FollowUpActions } from "@/components/applications/follow-up-actions";
import { EventDialog } from "@/components/calendar/event-dialog";
import { Button, buttonClass } from "@/components/ui/button";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { Badge, Card, CardHeader, EmptyState, PageHeader } from "@/components/ui/primitives";
import { EVENT_STYLES } from "@/lib/constants";
import { getApplicationOptions } from "@/lib/data/applications";
import { getCalendarMonth, getUpcomingEvents } from "@/lib/data/events";
import { addDays, daysInMonth, fmtDate, fmtMonthLong, hm, isYmd, startOfMonth, weekdayOf, ymd } from "@/lib/time";
import { cn, firstParam, humanize } from "@/lib/utils";

export const metadata: Metadata = { title: "Calendar" };

type SP = Record<string, string | string[] | undefined>;
const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default async function CalendarPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const today = ymd();
  const m = firstParam(sp.m);
  const month = m && /^\d{4}-\d{2}$/.test(m) && isYmd(`${m}-01`) ? m : today.slice(0, 7);
  const d = firstParam(sp.d);
  const selected = d && isYmd(d) && d.startsWith(month) ? d : month === today.slice(0, 7) ? today : `${month}-01`;

  const [cal, applications, upcoming] = await Promise.all([getCalendarMonth(month), getApplicationOptions(), getUpcomingEvents(5)]);

  const first = startOfMonth(`${month}-01`);
  const lead = (weekdayOf(first) + 6) % 7; // Monday-first
  const total = daysInMonth(first);
  const cells: (string | null)[] = [...Array<null>(lead).fill(null), ...Array.from({ length: total }, (_, i) => addDays(first, i))];
  while (cells.length % 7 !== 0) cells.push(null);

  const dayEvents = cal.eventsByDay.get(selected) ?? [];
  const dayFollowUps = cal.followUps.get(selected) ?? [];

  return (
    <>
      <PageHeader
        title="Calendar"
        description="Interviews, calls and follow-ups, all in Dubai time (GST)."
        actions={
          <EventDialog applications={applications} defaultDate={selected}>
            <Button>
              <Plus className="size-4" /> Add event
            </Button>
          </EventDialog>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">{fmtMonthLong(first)}</h2>
            <div className="flex items-center gap-1">
              <Link href={`?m=${cal.prev}`} aria-label="Previous month" className={buttonClass("ghost", "icon")}>
                <ChevronLeft className="size-4" />
              </Link>
              {month !== today.slice(0, 7) && (
                <Link href="/calendar" className={buttonClass("secondary", "sm")}>
                  Today
                </Link>
              )}
              <Link href={`?m=${cal.next}`} aria-label="Next month" className={buttonClass("ghost", "icon")}>
                <ChevronRight className="size-4" />
              </Link>
            </div>
          </div>

          <div className="p-2 sm:p-4">
            <div className="grid grid-cols-7 pb-2 text-center text-xs font-medium text-slate-500">
              {DOW.map((x) => (
                <span key={x}>{x}</span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {cells.map((date, i) => {
                if (!date) return <span key={`b${i}`} />;
                const evs = cal.eventsByDay.get(date)?.length ?? 0;
                const fus = cal.followUps.get(date)?.length ?? 0;
                const isSel = date === selected;
                const isToday = date === today;
                return (
                  <Link
                    key={date}
                    href={`?m=${month}&d=${date}`}
                    scroll={false}
                    aria-label={`${fmtDate(date)}: ${evs} events, ${fus} follow-ups`}
                    aria-current={isSel ? "date" : undefined}
                    className={cn(
                      "flex aspect-square min-h-11 flex-col items-center justify-between rounded-xl p-1.5 text-sm transition-colors sm:aspect-[4/3] sm:items-start sm:p-2",
                      isSel ? "bg-brand-600 text-white" : "hover:bg-slate-100",
                      !isSel && isToday && "bg-brand-50 font-semibold text-brand-700 ring-1 ring-brand-200",
                    )}
                  >
                    <span className="tabular-nums">{Number(date.slice(8))}</span>
                    {(evs > 0 || fus > 0) && (
                      <span className="flex items-center gap-1">
                        {evs > 0 && <span className={cn("size-1.5 rounded-full", isSel ? "bg-white" : "bg-amber-500")} />}
                        {fus > 0 && <span className={cn("size-1.5 rounded-full", isSel ? "bg-white/70" : "bg-sky-500")} />}
                        <span className={cn("hidden text-[10px] tabular-nums sm:inline", isSel ? "text-white/80" : "text-slate-400")}>
                          {evs + fus}
                        </span>
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
            <div className="mt-3 flex items-center gap-4 px-1 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-amber-500" /> Meetings
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-sky-500" /> Follow-ups
              </span>
            </div>
          </div>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader
              title={selected === today ? "Today" : fmtDate(selected)}
              description={selected === today ? fmtDate(selected) : undefined}
              action={
                <EventDialog applications={applications} defaultDate={selected}>
                  <Button size="sm" variant="secondary">
                    <Plus className="size-3.5" /> Event
                  </Button>
                </EventDialog>
              }
            />
            {dayEvents.length === 0 && dayFollowUps.length === 0 ? (
              <EmptyState icon={<CalendarDays className="size-5" />} title="Nothing scheduled" description="Add an interview or call for this day." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {dayEvents.map((e) => (
                  <li key={e.id} className="px-5 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">{e.title}</p>
                        <p className="mt-0.5 text-xs tabular-nums text-slate-500">
                          {hm(e.startsAt)}
                          {e.endsAt ? `–${hm(e.endsAt)}` : ""}
                        </p>
                      </div>
                      <Badge className={EVENT_STYLES[e.type]}>{humanize(e.type)}</Badge>
                    </div>
                    {(e.location || e.application) && (
                      <p className="mt-1 flex items-center gap-1 truncate text-xs text-slate-500">
                        <MapPin className="size-3 shrink-0" />
                        {[e.application?.company, e.location].filter(Boolean).join(" · ")}
                      </p>
                    )}
                    {e.notes && <p className="mt-1 line-clamp-2 text-xs text-slate-500">{e.notes}</p>}
                    <div className="mt-1 flex justify-end">
                      <EventDialog event={e} applications={applications}>
                        <Button variant="ghost" size="icon" aria-label={`Edit ${e.title}`}>
                          <Pencil className="size-4" />
                        </Button>
                      </EventDialog>
                      <ConfirmDelete name={e.title} onConfirm={deleteEvent.bind(null, e.id)} success="Event deleted" />
                    </div>
                  </li>
                ))}
                {dayFollowUps.map((f) => (
                  <li key={`${f.kind}${f.id}`} className="flex items-center justify-between gap-2 px-5 py-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="rounded-lg bg-sky-50 p-1.5 text-sky-600">
                        {f.kind === "application" ? <Briefcase className="size-3.5" /> : <UserRound className="size-3.5" />}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">Follow up: {f.label}</p>
                        <p className="truncate text-xs text-slate-500">{f.sub}</p>
                      </div>
                    </div>
                    {selected <= today && <FollowUpActions kind={f.kind} id={f.id} />}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader title="Coming up" />
            {upcoming.length === 0 ? (
              <p className="px-5 py-6 text-center text-sm text-slate-400">No upcoming events.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {upcoming.map((e) => (
                  <li key={e.id}>
                    <Link href={`?m=${ymd(e.startsAt).slice(0, 7)}&d=${ymd(e.startsAt)}`} className="flex items-center justify-between gap-2 px-5 py-3 hover:bg-slate-50">
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-slate-900">{e.title}</span>
                        <span className="block text-xs text-slate-500">
                          {fmtDate(ymd(e.startsAt))} · {hm(e.startsAt)}
                        </span>
                      </span>
                      <Badge className={EVENT_STYLES[e.type]}>{humanize(e.type)}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
