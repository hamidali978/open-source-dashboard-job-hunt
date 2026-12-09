import type { Metadata } from "next";
import { ChevronLeft, ChevronRight, FileText, Flame, ListChecks, Plus, Upload } from "lucide-react";
import Link from "next/link";
import { RoutineChecklist } from "@/components/routine/routine-checklist";
import { PlanDelete } from "@/components/routine/plan-card";
import { PlanImportDialog } from "@/components/routine/plan-import-dialog";
import { StarterButton } from "@/components/routine/starter-button";
import { TaskDialog } from "@/components/routine/task-dialog";
import { TaskRowActions } from "@/components/routine/task-row-actions";
import { Button, buttonClass } from "@/components/ui/button";
import { BarChart } from "@/components/ui/charts";
import { Badge, Card, CardHeader, EmptyState, PageHeader, ProgressRing } from "@/components/ui/primitives";
import { RECURRENCE_LABEL, WEEKDAY_LABELS } from "@/lib/constants";
import { aiPlanAvailable } from "@/actions/plan";
import { getLatestPlan } from "@/lib/data/plan";
import { getRoutineDay, getRoutineHistory, listAllTasks } from "@/lib/data/routine";
import { buildWeek, defaultWeekStart } from "@/lib/week";
import { addDays, fmtDate, fmtDay, isYmd, relativeDay, startOfWeek, ymd, ymdFromDate } from "@/lib/time";
import { cn, firstParam, pct } from "@/lib/utils";

export const metadata: Metadata = { title: "Daily routine" };

type SP = Record<string, string | string[] | undefined>;

export default async function RoutinePage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const today = ymd();
  const requested = firstParam(sp.d);
  const date = requested && isYmd(requested) && requested <= today ? requested : today;

  const [day, tasks, history, plan, aiAvailable] = await Promise.all([getRoutineDay(date), listAllTasks(), getRoutineHistory(14), getLatestPlan(), aiPlanAvailable()]);
  const requestedWeek = firstParam(sp.w);
  const weekStart = requestedWeek && isYmd(requestedWeek) ? startOfWeek(requestedWeek) : defaultWeekStart(tasks, today);
  const week = buildWeek(tasks, today, weekStart);
  const otherTaskCount = tasks.filter((t) => !t.planId).length;
  const progress = pct(day.done, day.total);
  const isToday = date === today;

  return (
    <>
      <PageHeader
        title="Daily routine"
        description="Build the habits that keep your search moving."
        actions={
          <div className="flex flex-wrap gap-2">
            <PlanImportDialog hasPlan={!!plan} aiAvailable={aiAvailable} otherTaskCount={otherTaskCount}>
              <Button variant="secondary">
                <Upload className="size-4" /> Import plan
              </Button>
            </PlanImportDialog>
            <TaskDialog>
              <Button>
                <Plus className="size-4" /> Add task
              </Button>
            </TaskDialog>
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">{isToday ? "Today" : fmtDate(date)}</h2>
                <p className="text-xs text-slate-500">{isToday ? fmtDate(date) : relativeDay(date, today)}</p>
              </div>
              <div className="flex items-center gap-1">
                <Link href={`?d=${addDays(date, -1)}`} aria-label="Previous day" className={buttonClass("ghost", "icon")}>
                  <ChevronLeft className="size-4" />
                </Link>
                {!isToday && (
                  <Link href="/routine" className={buttonClass("secondary", "sm")}>
                    Today
                  </Link>
                )}
                <Link
                  href={`?d=${addDays(date, 1)}`}
                  aria-label="Next day"
                  aria-disabled={isToday}
                  tabIndex={isToday ? -1 : undefined}
                  className={cn(buttonClass("ghost", "icon"), isToday && "pointer-events-none opacity-30")}
                >
                  <ChevronRight className="size-4" />
                </Link>
              </div>
            </div>

            {day.total === 0 ? (
              <EmptyState
                icon={<ListChecks className="size-6" />}
                title={tasks.length === 0 ? "No routine yet" : "Nothing scheduled this day"}
                description={tasks.length === 0 ? "Start with a proven job-hunt routine, then make it yours." : "Tasks appear here based on their schedule."}
                action={tasks.length === 0 && <StarterButton />}
              />
            ) : (
              <>
                <div className="flex items-center gap-5 border-b border-slate-100 px-5 py-4">
                  <ProgressRing value={progress} size={84} />
                  <div>
                    <p className="text-lg font-semibold tabular-nums text-slate-900">
                      {day.done}/{day.total} done
                    </p>
                    <p className="text-sm text-slate-500">
                      {progress === 100 ? "All done. Great work!" : `${day.total - day.done} to go`}
                    </p>
                  </div>
                </div>
                <RoutineChecklist items={day.items} date={date} />
              </>
            )}
          </Card>

          <Card>
            <CardHeader
              title={weekStart === startOfWeek(today) ? "This week" : weekStart === addDays(startOfWeek(today), 7) ? "Next week" : "Week of " + fmtDay(weekStart)}
              description={`${fmtDay(weekStart)} to ${fmtDay(addDays(weekStart, 6))}`}
              action={
                <div className="flex items-center gap-1">
                  <Link href={`?w=${addDays(weekStart, -7)}`} aria-label="Previous week" className={buttonClass("ghost", "icon")}>
                    <ChevronLeft className="size-4" />
                  </Link>
                  <Link href={`?w=${addDays(weekStart, 7)}`} aria-label="Next week" className={buttonClass("ghost", "icon")}>
                    <ChevronRight className="size-4" />
                  </Link>
                </div>
              }
            />
            {tasks.filter((t) => t.active).length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-400">Import a plan or add tasks to see your week.</p>
            ) : (
              <div className="grid divide-y divide-slate-100 sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4">
                {week.map((d) => (
                  <div key={d.date} className={cn("min-w-0 p-4 sm:border-b sm:border-slate-100", d.isToday && "bg-amber-50/60")}>
                    <p className="text-sm font-semibold text-night-900">{d.name}</p>
                    <p className="text-xs text-slate-400">
                      {fmtDay(d.date)}
                      {d.isToday && <span className="ml-1.5 font-medium text-amber-700">today</span>}
                    </p>
                    {d.tasks.length === 0 ? (
                      <p className="mt-2 text-xs text-slate-400">Nothing scheduled</p>
                    ) : (
                      <ul className="mt-2 space-y-1.5">
                        {d.tasks.map((t, i) => (
                          <li key={i} className="text-xs leading-snug text-slate-700">
                            {t.at && <span className="mr-1.5 font-medium tabular-nums text-slate-500">{t.at}</span>}
                            {t.title}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <CardHeader title="All routine tasks" description="Manage what repeats and when." />
            {tasks.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-slate-400">No tasks yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {tasks.map((t) => (
                  <li key={t.id} className={cn("flex items-center justify-between gap-3 px-5 py-3", !t.active && "opacity-60")}>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">{t.title}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                        <span>
                          {t.recurrence === "CUSTOM"
                            ? t.daysOfWeek.map((d) => WEEKDAY_LABELS[d]).join(", ")
                            : t.recurrence === "ONCE" && t.onceDate
                              ? `${WEEKDAY_LABELS[new Date(t.onceDate).getUTCDay()]} ${fmtDay(ymdFromDate(t.onceDate))}`
                              : RECURRENCE_LABEL[t.recurrence]}
                        </span>
                        {t.remindAt && <span>· remind {t.remindAt}</span>}
                        {!t.active && <Badge className="bg-slate-100 text-slate-500 ring-slate-200">Paused</Badge>}
                      </p>
                    </div>
                    <TaskRowActions task={t} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Uploaded plan" description={plan ? `Saved ${fmtDate(ymd(plan.createdAt))}` : "What the assistant reads"} />
            {plan ? (
              <div className="space-y-3 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-sm font-medium text-slate-900">
                      <FileText className="size-4 shrink-0 text-slate-400" />
                      <span className="truncate">{plan.title}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">{plan.taskCount} tasks created from it</p>
                  </div>
                  <PlanDelete id={plan.id} title={plan.title} />
                </div>
                <details className="rounded-lg border border-slate-200">
                  <summary className="cursor-pointer select-none px-3 py-2 text-xs font-medium text-slate-600">View original text</summary>
                  <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words border-t border-slate-200 p-3 font-sans text-xs text-slate-700">{plan.sourceText}</pre>
                </details>
                <p className="text-xs text-slate-500">Ask the assistant “show my weekly routine” or “what's on Monday?”.</p>
              </div>
            ) : (
              <div className="space-y-3 p-5">
                <p className="text-sm text-slate-600">Made a plan in ChatGPT? Import it here and the assistant can read it back to you by day.</p>
                <PlanImportDialog hasPlan={false} aiAvailable={aiAvailable} otherTaskCount={otherTaskCount}>
                  <Button variant="secondary" size="sm">
                    <Upload className="size-4" /> Import plan
                  </Button>
                </PlanImportDialog>
              </div>
            )}
          </Card>
          <Card className="p-5">
            <div className="flex items-center gap-3">
              <span className="rounded-lg bg-amber-50 p-2 text-amber-600">
                <Flame className="size-5" />
              </span>
              <div>
                <p className="text-2xl font-semibold tabular-nums text-slate-900">{history.streak}</p>
                <p className="text-xs text-slate-500">day streak (≥50% done)</p>
              </div>
            </div>
          </Card>
          <Card>
            <CardHeader title="Last 14 days" description="Completion rate per day" />
            <div className="p-5">
              <BarChart
                data={history.days.map((d) => ({ label: d.label.split(" ")[0] ?? d.label, values: [d.pct] }))}
                series={[{ name: "Completion", className: "bg-brand-600" }]}
                max={100}
                suffix="%"
                height={140}
              />
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
