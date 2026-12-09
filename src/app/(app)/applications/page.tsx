import type { Metadata } from "next";
import type { ApplicationStatus } from "@prisma/client";
import { Briefcase, ExternalLink, Pencil, Plus, ClipboardPaste } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { deleteApplication } from "@/actions/applications";
import { ApplicationDialog } from "@/components/applications/application-dialog";
import { StatusSelect } from "@/components/applications/status-select";
import { Button } from "@/components/ui/button";
import { BulkImportDialog } from "@/components/bulk/bulk-import-dialog";
import { aiPlanAvailable } from "@/actions/plan";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { FilterBar } from "@/components/ui/filter-bar";
import { Pagination } from "@/components/ui/pagination";
import { Card, EmptyState, PageHeader, Skeleton } from "@/components/ui/primitives";
import { APPLICATION_STATUSES } from "@/lib/constants";
import {
  getCompanyNames,
  listApplications,
  type ApplicationRow,
  type ApplicationSort,
} from "@/lib/data/applications";
import { fmtDay, relativeDay, ymd, ymdFromDate } from "@/lib/time";
import { buildQuery, cn, firstParam, humanize } from "@/lib/utils";

export const metadata: Metadata = { title: "Applications" };

type SP = Record<string, string | string[] | undefined>;
const SORTS: ApplicationSort[] = ["recent", "applied", "followup", "company"];

function SortLink({ sp, value, label, current }: { sp: SP; value: ApplicationSort; label: string; current: ApplicationSort }) {
  return (
    <Link
      href={buildQuery(sp, { sort: value === "recent" ? undefined : value, page: undefined })}
      className={cn(
        "rounded-md px-2 py-1 text-xs font-medium",
        current === value ? "bg-slate-900 text-white" : "text-slate-500 hover:bg-slate-100",
      )}
    >
      {label}
    </Link>
  );
}

function FollowUpCell({ row, today }: { row: ApplicationRow; today: string }) {
  if (!row.followUpDate) return <span className="text-slate-300">—</span>;
  const d = ymdFromDate(row.followUpDate);
  const overdue = d < today && !["REJECTED", "WITHDRAWN", "GHOSTED", "ACCEPTED"].includes(row.status);
  return (
    <span className={cn("text-sm", overdue ? "font-medium text-rose-600" : "text-slate-600")}>
      {fmtDay(d)} <span className="text-xs text-slate-400">· {relativeDay(d, today)}</span>
    </span>
  );
}

async function Results({ sp }: { sp: SP }) {
  const status = firstParam(sp.status);
  const sort = firstParam(sp.sort);
  const page = Math.max(1, Number.parseInt(firstParam(sp.page) ?? "1", 10) || 1);
  const [{ rows, total, pageCount }, companyNames] = await Promise.all([
    listApplications({
      q: firstParam(sp.q)?.trim() || undefined,
      status: APPLICATION_STATUSES.includes(status as ApplicationStatus) ? (status as ApplicationStatus) : undefined,
      due: firstParam(sp.due) === "1",
      sort: SORTS.includes(sort as ApplicationSort) ? (sort as ApplicationSort) : "recent",
      page,
    }),
    getCompanyNames(),
  ]);
  const today = ymd();
  const currentSort = SORTS.includes(sort as ApplicationSort) ? (sort as ApplicationSort) : "recent";
  const filtered = Object.keys(sp).some((k) => !["page", "sort"].includes(k));

  if (rows.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={<Briefcase className="size-6" />}
          title={filtered ? "No applications match" : "No applications yet"}
          description={filtered ? "Try a different search or clear the filters." : "Log your first application to start tracking your pipeline."}
          action={
            !filtered && (
              <ApplicationDialog companyNames={companyNames}>
                <Button>
                    <Plus className="size-4" /> Add application
                  </Button>
              </ApplicationDialog>
            )
          }
        />
      </Card>
    );
  }

  return (
    <>
      <div className="mb-2 flex items-center gap-1 text-xs text-slate-500">
        Sort:
        <SortLink sp={sp} value="recent" label="Recent" current={currentSort} />
        <SortLink sp={sp} value="applied" label="Applied date" current={currentSort} />
        <SortLink sp={sp} value="followup" label="Follow-up" current={currentSort} />
        <SortLink sp={sp} value="company" label="Company" current={currentSort} />
      </div>

      {/* Desktop table */}
      <Card className="hidden overflow-hidden md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-100 bg-slate-50/60 text-xs font-semibold text-slate-600">
            <tr>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Applied</th>
              <th className="px-4 py-3">Follow-up</th>
              <th className="px-4 py-3">Recruiter</th>
              <th className="w-24 px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50/60">
                <td className="max-w-[280px] px-4 py-3">
                  <p className="truncate font-medium text-slate-900">{r.title}</p>
                  <p className="truncate text-slate-500">
                    {r.company}
                    {r.location ? ` · ${r.location}` : ""}
                  </p>
                  {r.salary && <p className="truncate text-xs text-slate-400">{r.salary}</p>}
                </td>
                <td className="px-4 py-3">
                  <StatusSelect id={r.id} status={r.status} />
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                  {r.appliedDate ? fmtDay(ymdFromDate(r.appliedDate)) : <span className="text-slate-300">—</span>}
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  <FollowUpCell row={r} today={today} />
                </td>
                <td className="max-w-[160px] truncate px-4 py-3 text-slate-600">{r.recruiterName ?? <span className="text-slate-300">—</span>}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-0.5">
                    {r.jobUrl && (
                      <a
                        href={r.jobUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open job post for ${r.title}`}
                        className="inline-flex size-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                      >
                        <ExternalLink className="size-4" />
                      </a>
                    )}
                    <ApplicationDialog application={r} companyNames={companyNames}>
                      <Button variant="ghost" size="icon" aria-label={`Edit ${r.title}`}>
                          <Pencil className="size-4" />
                        </Button>
                    </ApplicationDialog>
                    <ConfirmDelete name={`${r.title} @ ${r.company}`} onConfirm={deleteApplication.bind(null, r.id)} success="Application deleted" />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {/* Mobile cards */}
      <ul className="space-y-3 md:hidden">
        {rows.map((r) => (
          <li key={r.id}>
            <Card className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-900">{r.title}</p>
                  <p className="truncate text-sm text-slate-500">
                    {r.company}
                    {r.location ? ` · ${r.location}` : ""}
                  </p>
                </div>
                <StatusSelect id={r.id} status={r.status} />
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-500">
                <div>
                  <dt className="text-slate-400">Applied</dt>
                  <dd>{r.appliedDate ? fmtDay(ymdFromDate(r.appliedDate)) : "—"}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Follow-up</dt>
                  <dd>
                    <FollowUpCell row={r} today={today} />
                  </dd>
                </div>
              </dl>
              <div className="mt-3 flex items-center justify-end gap-1 border-t border-slate-100 pt-2">
                {r.jobUrl && (
                  <a
                    href={r.jobUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Open job post"
                    className="inline-flex size-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                  >
                    <ExternalLink className="size-4" />
                  </a>
                )}
                <ApplicationDialog application={r} companyNames={companyNames}>
                  <Button variant="ghost" size="icon" aria-label={`Edit ${r.title}`}>
                      <Pencil className="size-4" />
                    </Button>
                </ApplicationDialog>
                <ConfirmDelete name={`${r.title} @ ${r.company}`} onConfirm={deleteApplication.bind(null, r.id)} success="Application deleted" />
              </div>
            </Card>
          </li>
        ))}
      </ul>

      <Pagination page={page} pageCount={pageCount} total={total} searchParams={sp} />
    </>
  );
}

function ResultsSkeleton() {
  return (
    <Card className="divide-y divide-slate-100">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="flex items-center gap-4 px-4 py-4">
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-3 w-1/4" />
          </div>
          <Skeleton className="h-6 w-20 rounded-full" />
          <Skeleton className="hidden h-4 w-16 sm:block" />
        </div>
      ))}
    </Card>
  );
}

export default async function ApplicationsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const aiAvailable = await aiPlanAvailable();
  const companyNames = await getCompanyNames();
  // Key forces the skeleton to show on every filter change.
  const key = JSON.stringify(sp);

  return (
    <>
      <PageHeader
        title="Applications"
        description="Every role you've applied to, with follow-ups and recruiter details."
        actions={
          <div className="flex flex-wrap gap-2">
            <BulkImportDialog kind="jobs" aiAvailable={aiAvailable}>
              <Button variant="secondary">
                <ClipboardPaste className="size-4" /> Paste from ChatGPT
              </Button>
            </BulkImportDialog>
            <ApplicationDialog companyNames={companyNames}>
              <Button>
                <Plus className="size-4" /> Add application
              </Button>
            </ApplicationDialog>
          </div>
        }
      />
      <FilterBar
        placeholder="Search company, title, recruiter…"
        filters={[
          { name: "status", label: "All statuses", options: APPLICATION_STATUSES.map((s) => ({ value: s, label: humanize(s) })) },
        ]}
        toggles={[{ name: "due", label: "Follow-ups due" }]}
      />
      <Suspense key={key} fallback={<ResultsSkeleton />}>
        <Results sp={sp} />
      </Suspense>
    </>
  );
}
