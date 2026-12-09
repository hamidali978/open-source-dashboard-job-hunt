import type { Metadata } from "next";
import { ArrowDownRight, ArrowUpRight, BarChart3, Minus } from "lucide-react";
import Link from "next/link";
import { BarChart, HBars } from "@/components/ui/charts";
import { buttonClass } from "@/components/ui/button";
import { Card, CardHeader, EmptyState, PageHeader, ProgressBar } from "@/components/ui/primitives";
import { STATUS_BAR } from "@/lib/constants";
import { getReport, type ReportRange } from "@/lib/data/reports";
import { cn, firstParam, humanize, pct } from "@/lib/utils";

export const metadata: Metadata = { title: "Reports" };

function Delta({ now, prev }: { now: number; prev: number }) {
  const diff = now - prev;
  const Icon = diff > 0 ? ArrowUpRight : diff < 0 ? ArrowDownRight : Minus;
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-xs font-medium", diff > 0 ? "text-emerald-600" : diff < 0 ? "text-rose-600" : "text-slate-400")}>
      <Icon className="size-3.5" />
      {diff > 0 ? "+" : ""}
      {diff} vs last
    </span>
  );
}

function Metric({ label, value, now, prev }: { label: string; value: number; now: number; prev: number }) {
  return (
    <Card className="p-4">
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <div className="mt-2 flex items-end justify-between gap-2">
        <p className="text-3xl font-semibold tabular-nums tracking-tight text-slate-900">{value}</p>
        <Delta now={now} prev={prev} />
      </div>
    </Card>
  );
}

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const range: ReportRange = firstParam(sp.range) === "monthly" ? "monthly" : "weekly";
  const r = await getReport(range);
  const noData = r.funnel.applied === 0 && r.pipeline.length === 0;
  const f = r.funnel;
  const goalPct = r.goal ? pct(r.current.applications, r.goal) : null;

  return (
    <>
      <PageHeader
        title="Reports"
        description="Your job-search progress, week by week and month by month."
        actions={
          <div className="inline-flex rounded-lg bg-slate-200/60 p-0.5" role="tablist" aria-label="Report range">
            {(["weekly", "monthly"] as const).map((x) => (
              <Link
                key={x}
                href={`?range=${x}`}
                role="tab"
                aria-selected={range === x}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium capitalize",
                  range === x ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800",
                )}
              >
                {x}
              </Link>
            ))}
          </div>
        }
      />

      {noData ? (
        <Card>
          <EmptyState
            icon={<BarChart3 className="size-6" />}
            title="No data yet"
            description="Log applications and update their status, and your reports will fill in automatically."
            action={
              <Link href="/applications" className={buttonClass("primary")}>
                Go to applications
              </Link>
            }
          />
        </Card>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <Metric label={`Applications this ${r.rangeLabel}`} value={r.current.applications} now={r.current.applications} prev={r.previous.applications} />
            <Metric label={`Interviews this ${r.rangeLabel}`} value={r.current.interviews} now={r.current.interviews} prev={r.previous.interviews} />
            <Metric label={`Offers this ${r.rangeLabel}`} value={r.current.offers} now={r.current.offers} prev={r.previous.offers} />
            <Card className="p-4">
              <p className="text-sm font-medium text-slate-500">Routine consistency</p>
              <p className="mt-2 text-3xl font-semibold tabular-nums tracking-tight text-slate-900">{r.routineAvg}%</p>
              <p className="mt-1 text-xs text-slate-500">avg. daily completion</p>
            </Card>
          </div>

          {goalPct !== null && r.goal !== null && (
            <Card className="p-5">
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="font-medium text-slate-900">Weekly application goal</span>
                <span className="tabular-nums text-slate-500">
                  {r.current.applications} / {r.goal} <span className="text-xs">(5 days × daily goal)</span>
                </span>
              </div>
              <ProgressBar value={goalPct} barClassName={goalPct >= 100 ? "bg-emerald-500" : "bg-brand-600"} />
            </Card>
          )}

          <Card>
            <CardHeader title={range === "weekly" ? "Last 8 weeks" : "Last 6 months"} description="Applications, interviews and offers over time" />
            <div className="px-5 pb-5 pt-8">
              <BarChart
                data={r.buckets.map((b) => ({ label: b.label, values: [b.applications, b.interviews, b.offers] }))}
                series={[
                  { name: "Applications", className: "bg-brand-600" },
                  { name: "Interviews", className: "bg-amber-500" },
                  { name: "Offers", className: "bg-emerald-500" },
                ]}
                height={200}
              />
            </div>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader title="Conversion funnel" description={`Applications submitted in the last ${range === "weekly" ? "8 weeks" : "6 months"}`} />
              <div className="space-y-5 p-5">
                <HBars
                  rows={[
                    { label: "Applied", value: f.applied, barClassName: "bg-brand-600" },
                    { label: "Heard back", value: f.responded, barClassName: "bg-violet-500", note: `${f.responseRate}%` },
                    { label: "Interviewed", value: f.interviewed, barClassName: "bg-amber-500", note: `${f.interviewRate}%` },
                    { label: "Offers", value: f.offers, barClassName: "bg-emerald-500", note: `${f.offerRate}% of interviews` },
                  ]}
                />
                <p className="text-xs text-slate-500">
                  Interview conversion: <span className="font-semibold text-slate-900">{f.interviewRate}%</span> of applications reach an interview.
                </p>
              </div>
            </Card>

            <Card>
              <CardHeader title="Routine consistency" description="Average daily completion by period" />
              <div className="px-5 pb-5 pt-8">
                <BarChart
                  data={r.buckets.map((b) => ({ label: b.label, values: [b.routine] }))}
                  series={[{ name: "Routine", className: "bg-emerald-500" }]}
                  max={100}
                  suffix="%"
                  height={170}
                />
              </div>
            </Card>

            <Card>
              <CardHeader title="Pipeline by status" description="All applications, current status" />
              <div className="p-5">
                <HBars
                  rows={r.pipeline
                    .sort((a, b) => b.count - a.count)
                    .map((p) => ({ label: humanize(p.status), value: p.count, barClassName: STATUS_BAR[p.status] }))}
                />
              </div>
            </Card>

            <Card>
              <CardHeader title="Where you apply" description="Top sources in this range" />
              <div className="p-5">
                <HBars rows={r.sources.map(([label, value]) => ({ label, value }))} empty="Add a source when logging applications." />
              </div>
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
