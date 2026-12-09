import type { Metadata } from "next";
import {
  Briefcase,
  BellRing,
  Building2,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  MessageSquareMore,
  Plus,
  Target,
  Trophy,
  UserPlus,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { FollowUpActions } from "@/components/applications/follow-up-actions";
import { EventDialog } from "@/components/calendar/event-dialog";
import { CompanyDialog } from "@/components/companies/company-dialog";
import { ContactDialog } from "@/components/contacts/contact-dialog";
import { QuickAddTrigger } from "@/components/quick-add/trigger";
import { Linkedin } from "@/components/ui/icons";
import { Button, buttonClass } from "@/components/ui/button";
import { BarChart } from "@/components/ui/charts";
import { Badge, Card, CardHeader, EmptyState, ProgressBar, StatCard, SunGauge } from "@/components/ui/primitives";
import { EVENT_STYLES } from "@/lib/constants";
import { getApplicationOptions } from "@/lib/data/applications";
import { getDashboard } from "@/lib/data/dashboard";
import { fmtDate, fmtDay, hm, relativeDay, ymd } from "@/lib/time";
import { humanize, pct } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };

function greeting(): string {
  const h = Number(hm().slice(0, 2));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default async function DashboardPage() {
  const [d, applications] = await Promise.all([getDashboard(), getApplicationOptions()]);
    const routinePct = pct(d.routine.done, d.routine.total);
  const conversion = pct(d.totals.interviewed, d.totals.total);
  const weekTotal = d.activity.slice(-7).reduce((s, a) => s + a.count, 0);

  return (
    <>
      <header className="mb-6">
        <p className="text-sm text-slate-500">{fmtDate(d.today)}, Dubai</p>
        <h1 className="mt-1 font-display text-[2rem] font-semibold leading-tight tracking-tight text-night-900">{greeting()}</h1>
        <p className="mt-1 text-sm text-slate-500">
          {d.totals.followUps > 0
            ? `You have ${d.totals.followUps} follow-up${d.totals.followUps === 1 ? "" : "s"} waiting.`
            : "No follow-ups waiting. Keep the momentum going."}
        </p>
      </header>

      {/* Quick actions */}
      <div className="mb-6 flex flex-wrap gap-2">
        <QuickAddTrigger tab="job">
          <Button>
            <Plus className="size-4" /> Add a job
          </Button>
        </QuickAddTrigger>
        <QuickAddTrigger tab="outreach">
          <Button variant="secondary">
            <Linkedin className="size-4" /> Log LinkedIn outreach
          </Button>
        </QuickAddTrigger>
        <EventDialog applications={applications}>
          <Button variant="secondary">
            <CalendarPlus className="size-4" /> Add meeting
          </Button>
        </EventDialog>
        <ContactDialog>
          <Button variant="secondary">
            <UserPlus className="size-4" /> Add contact
          </Button>
        </ContactDialog>
        <CompanyDialog>
          <Button variant="secondary">
            <Building2 className="size-4" /> Add company
          </Button>
        </CompanyDialog>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Applications" value={d.totals.total} sub="all time" icon={<Briefcase className="size-4" />} tone="indigo" />
        <StatCard label="In pipeline" value={d.totals.pipeline} sub="active right now" icon={<Target className="size-4" />} tone="sky" />
        <StatCard
          label="Interviews"
          value={d.totals.interviewed}
          sub={d.totals.total ? `${conversion}% of applications` : "none yet"}
          icon={<MessageSquareMore className="size-4" />}
          tone="amber"
        />
        <StatCard label="Offers" value={d.totals.offers} icon={<Trophy className="size-4" />} tone="emerald" />
        <StatCard
          label="Follow-ups due"
          value={d.totals.followUps}
          sub={d.totals.followUps ? "today or overdue" : "all clear"}
          icon={<BellRing className="size-4" />}
          tone={d.totals.followUps ? "rose" : "slate"}
        />
        <StatCard label="Meetings" value={d.totals.upcomingWeek} sub="next 7 days" icon={<CalendarClock className="size-4" />} tone="slate" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* Daily progress */}
        <Card>
          <CardHeader title="Today's progress" description="Dubai time" />
          <div className="space-y-5 p-5">
            <div className="flex flex-col items-center">
              <SunGauge done={d.goal.done} target={d.goal.target} />
              <p className="-mt-1 text-sm text-slate-600">
                {d.goal.done >= d.goal.target ? "Daily goal reached" : `${d.goal.target - d.goal.done} more to hit today's goal`}
              </p>
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <span className="font-medium text-slate-900">Daily routine</span>
                <span className="tabular-nums text-slate-500">
                  {d.routine.done}/{d.routine.total}
                </span>
              </div>
              <ProgressBar value={routinePct} barClassName="bg-brand-600" />
              <Link href="/routine" className="mt-2 inline-block text-xs font-medium text-brand-700 underline-offset-2 hover:underline">
                {d.routine.total === 0 ? "Set up your routine" : "Open checklist"}
              </Link>
            </div>
          </div>
        </Card>

        {/* Activity chart */}
        <Card className="lg:col-span-2">
          <CardHeader title="Applications sent" description={`Last 14 days · ${weekTotal} in the past 7`} />
          <div className="px-5 pb-5 pt-7">
            <BarChart
              data={d.activity.map((a) => ({ label: a.label.split(" ")[0] ?? a.label, values: [a.count] }))}
              series={[{ name: "Applications", className: "bg-brand-600" }]}
              height={160}
            />
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {/* Follow-ups */}
        <Card>
          <CardHeader
            title="Follow-ups due"
            description="Today and overdue"
            action={
              d.totals.followUps > 0 && (
                <Link href="/applications?due=1&sort=followup" className={buttonClass("ghost", "sm")}>
                  View all
                </Link>
              )
            }
          />
          {d.followUps.length === 0 ? (
            <EmptyState icon={<CheckCircle2 className="size-5" />} title="All caught up" description="Set follow-up dates on applications and contacts to see them here." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {d.followUps.map((f) => {
                const overdue = f.due < d.today;
                return (
                  <li key={`${f.kind}${f.id}`} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="rounded-md bg-slate-100 p-1.5 text-slate-500">
                        {f.kind === "application" ? <Briefcase className="size-3.5" /> : <UserRound className="size-3.5" />}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">{f.label}</p>
                        <p className="truncate text-xs text-slate-500">
                          {f.sub} ·{" "}
                          <span className={overdue ? "font-medium text-rose-600" : "text-amber-700"}>
                            {fmtDay(f.due)} ({relativeDay(f.due, d.today)})
                          </span>
                        </p>
                      </div>
                    </div>
                    <FollowUpActions kind={f.kind} id={f.id} />
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {/* Upcoming meetings */}
        <Card>
          <CardHeader
            title="Upcoming meetings"
            description="Interviews, calls and networking"
            action={
              <Link href="/calendar" className={buttonClass("ghost", "sm")}>
                Calendar
              </Link>
            }
          />
          {d.upcoming.length === 0 ? (
            <EmptyState
              icon={<CalendarClock className="size-5" />}
              title="No upcoming meetings"
              description="Add interviews and calls to get reminders."
              action={
                <EventDialog applications={applications}>
                  <Button size="sm" variant="secondary">
                    <CalendarPlus className="size-3.5" /> Add meeting
                  </Button>
                </EventDialog>
              }
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {d.upcoming.map((e) => {
                const day = ymd(e.startsAt);
                return (
                  <li key={e.id}>
                    <Link href={`/calendar?m=${day.slice(0, 7)}&d=${day}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="w-12 shrink-0 rounded-lg bg-slate-100 py-1 text-center">
                          <p className="text-[11px] font-medium text-slate-500">{fmtDay(day).split(" ")[1]}</p>
                          <p className="text-base font-semibold leading-none tabular-nums text-slate-900">{fmtDay(day).split(" ")[0]}</p>
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">{e.title}</p>
                          <p className="truncate text-xs text-slate-500">
                            {relativeDay(day, d.today)} · {hm(e.startsAt)}
                            {e.application ? ` · ${e.application.company}` : ""}
                          </p>
                        </div>
                      </div>
                      <Badge className={EVENT_STYLES[e.type]}>{humanize(e.type)}</Badge>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
