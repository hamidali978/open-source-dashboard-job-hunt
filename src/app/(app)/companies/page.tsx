import type { Metadata } from "next";
import type { Priority } from "@prisma/client";
import { Building2, ExternalLink, Globe, MapPin, Pencil, Plus, ClipboardPaste } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { deleteCompany } from "@/actions/companies";
import { CompanyDialog } from "@/components/companies/company-dialog";
import { Button } from "@/components/ui/button";
import { BulkImportDialog } from "@/components/bulk/bulk-import-dialog";
import { aiPlanAvailable } from "@/actions/plan";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { Linkedin } from "@/components/ui/icons";
import { FilterBar } from "@/components/ui/filter-bar";
import { Pagination } from "@/components/ui/pagination";
import { Badge, Card, EmptyState, PageHeader, Skeleton } from "@/components/ui/primitives";
import { PRIORITIES, PRIORITY_STYLES } from "@/lib/constants";
import { listCompanies } from "@/lib/data/companies";
import { firstParam, humanize, pluralize } from "@/lib/utils";

export const metadata: Metadata = { title: "Companies" };

type SP = Record<string, string | string[] | undefined>;

function IconLink({ href, label, children }: { href: string; label: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={label}
      className="inline-flex size-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
    >
      {children}
    </a>
  );
}

async function Results({ sp }: { sp: SP }) {
  const priority = firstParam(sp.priority);
  const page = Math.max(1, Number.parseInt(firstParam(sp.page) ?? "1", 10) || 1);
  const { rows, total, pageCount } = await listCompanies({
    q: firstParam(sp.q)?.trim() || undefined,
    priority: PRIORITIES.includes(priority as Priority) ? (priority as Priority) : undefined,
    page,
  });
  const filtered = Object.keys(sp).some((k) => k !== "page");

  if (rows.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={<Building2 className="size-6" />}
          title={filtered ? "No companies match" : "No target companies yet"}
          description={filtered ? "Try a different search or clear the filters." : "Build your target list: DIFC banks, free-zone tech firms, big employers…"}
          action={
            !filtered && (
              <CompanyDialog>
                <Button>
                  <Plus className="size-4" /> Add company
                </Button>
              </CompanyDialog>
            )
          }
        />
      </Card>
    );
  }

  return (
    <>
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {rows.map((c) => (
          <li key={c.id}>
            <Card className="flex h-full flex-col p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate font-semibold text-slate-900">{c.name}</h3>
                  <p className="mt-0.5 flex items-center gap-1 truncate text-sm text-slate-500">
                    <MapPin className="size-3.5 shrink-0" />
                    {[c.industry, c.location].filter(Boolean).join(" · ") || "—"}
                  </p>
                </div>
                <Badge className={PRIORITY_STYLES[c.priority]}>{humanize(c.priority)}</Badge>
              </div>

              {c.notes && <p className="mt-3 line-clamp-3 whitespace-pre-line text-sm text-slate-600">{c.notes}</p>}

              <div className="mt-auto flex items-center justify-between gap-2 pt-4">
                <Link
                  href={`/applications?q=${encodeURIComponent(c.name)}`}
                  className="text-xs font-medium text-brand-600 hover:underline"
                >
                  {pluralize(c._count.applications, "application")}
                </Link>
                <div className="flex items-center">
                  {c.website && (
                    <IconLink href={c.website} label="Website">
                      <Globe className="size-4" />
                    </IconLink>
                  )}
                  {c.linkedin && (
                    <IconLink href={c.linkedin} label="LinkedIn">
                      <Linkedin className="size-4" />
                    </IconLink>
                  )}
                  {c.careersUrl && (
                    <IconLink href={c.careersUrl} label="Careers page">
                      <ExternalLink className="size-4" />
                    </IconLink>
                  )}
                  <CompanyDialog company={c}>
                    <Button variant="ghost" size="icon" aria-label={`Edit ${c.name}`}>
                      <Pencil className="size-4" />
                    </Button>
                  </CompanyDialog>
                  <ConfirmDelete
                    name={c.name}
                    description="Applications you logged for this company are kept."
                    onConfirm={deleteCompany.bind(null, c.id)}
                    success="Company deleted"
                  />
                </div>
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
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 6 }, (_, i) => (
        <Card key={i} className="space-y-3 p-4">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-12 w-full" />
        </Card>
      ))}
    </div>
  );
}

export default async function CompaniesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const aiAvailable = await aiPlanAvailable();
  return (
    <>
      <PageHeader
        title="Target companies"
        description="Research and prioritise the employers you want to land."
        actions={
          <div className="flex flex-wrap gap-2">
            <BulkImportDialog kind="companies" aiAvailable={aiAvailable}>
              <Button variant="secondary">
                <ClipboardPaste className="size-4" /> Paste from ChatGPT
              </Button>
            </BulkImportDialog>
          <CompanyDialog>
            <Button>
              <Plus className="size-4" /> Add company
            </Button>
          </CompanyDialog>
          </div>
        }
      />
      <FilterBar
        placeholder="Search name, industry, notes…"
        filters={[{ name: "priority", label: "All priorities", options: PRIORITIES.map((p) => ({ value: p, label: humanize(p) })) }]}
      />
      <Suspense key={JSON.stringify(sp)} fallback={<ResultsSkeleton />}>
        <Results sp={sp} />
      </Suspense>
    </>
  );
}
