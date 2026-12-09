import type { Metadata } from "next";
import type { ConnectionStatus, ContactType } from "@prisma/client";
import { History, Mail, Pencil, Phone, Plus, Users, ClipboardPaste } from "lucide-react";
import { Suspense } from "react";
import { deleteContact } from "@/actions/contacts";
import { FollowUpActions } from "@/components/applications/follow-up-actions";
import { ContactDialog } from "@/components/contacts/contact-dialog";
import { ContactHistoryDialog } from "@/components/contacts/contact-history-dialog";
import { Button } from "@/components/ui/button";
import { BulkImportDialog } from "@/components/bulk/bulk-import-dialog";
import { aiPlanAvailable } from "@/actions/plan";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { Linkedin } from "@/components/ui/icons";
import { FilterBar } from "@/components/ui/filter-bar";
import { Pagination } from "@/components/ui/pagination";
import { Badge, Card, EmptyState, PageHeader, Skeleton } from "@/components/ui/primitives";
import { CONNECTION_STATUSES, CONNECTION_STYLES, CONTACT_TYPES } from "@/lib/constants";
import { listContacts, type ContactRow } from "@/lib/data/contacts";
import { fmtDay, relativeDay, ymd, ymdFromDate } from "@/lib/time";
import { cn, firstParam, humanize } from "@/lib/utils";

export const metadata: Metadata = { title: "Network" };

type SP = Record<string, string | string[] | undefined>;

function ContactCard({ c, today }: { c: ContactRow; today: string }) {
  const due = c.nextFollowUp ? ymdFromDate(c.nextFollowUp) : null;
  const overdue = due !== null && due < today;
  const dueNow = due !== null && due <= today;
  const last = c.interactions[0];

  return (
    <Card className="flex h-full flex-col p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-semibold text-slate-900">{c.name}</h3>
          <p className="truncate text-sm text-slate-500">
            {[c.role, c.company].filter(Boolean).join(" · ") || humanize(c.type)}
          </p>
        </div>
        <Badge className={CONNECTION_STYLES[c.connectionStatus]}>{humanize(c.connectionStatus)}</Badge>
      </div>

      <p className="mt-2 text-xs text-slate-400">
        {humanize(c.type)}
        {last ? ` · last: ${humanize(last.channel)}, ${fmtDay(ymd(last.occurredAt))}` : " · no contact yet"}
      </p>

      {due && (
        <div
          className={cn(
            "mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm",
            overdue ? "bg-rose-50 text-rose-700" : dueNow ? "bg-amber-50 text-amber-800" : "bg-slate-50 text-slate-600",
          )}
        >
          <span>
            Follow up {fmtDay(due)} · <span className="font-medium">{relativeDay(due, today)}</span>
          </span>
          {dueNow && <FollowUpActions kind="contact" id={c.id} />}
        </div>
      )}

      {c.notes && <p className="mt-3 line-clamp-2 whitespace-pre-line text-sm text-slate-600">{c.notes}</p>}

      <div className="mt-auto flex items-center justify-between pt-4">
        <ContactHistoryDialog contactId={c.id} name={c.name} interactions={c.interactions}>
          <Button size="sm" variant="secondary">
            <History className="size-3.5" /> History ({c._count.interactions})
          </Button>
        </ContactHistoryDialog>
        <div className="flex items-center">
          {c.email && (
            <a href={`mailto:${c.email}`} aria-label="Email" className="inline-flex size-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100">
              <Mail className="size-4" />
            </a>
          )}
          {c.phone && (
            <a href={`tel:${c.phone}`} aria-label="Call" className="inline-flex size-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100">
              <Phone className="size-4" />
            </a>
          )}
          {c.linkedin && (
            <a
              href={c.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="LinkedIn"
              className="inline-flex size-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
            >
              <Linkedin className="size-4" />
            </a>
          )}
          <ContactDialog contact={c}>
            <Button variant="ghost" size="icon" aria-label={`Edit ${c.name}`}>
              <Pencil className="size-4" />
            </Button>
          </ContactDialog>
          <ConfirmDelete name={c.name} description="Their communication history is deleted too." onConfirm={deleteContact.bind(null, c.id)} success="Contact deleted" />
        </div>
      </div>
    </Card>
  );
}

async function Results({ sp }: { sp: SP }) {
  const type = firstParam(sp.type);
  const status = firstParam(sp.status);
  const page = Math.max(1, Number.parseInt(firstParam(sp.page) ?? "1", 10) || 1);
  const { rows, total, pageCount } = await listContacts({
    q: firstParam(sp.q)?.trim() || undefined,
    type: CONTACT_TYPES.includes(type as ContactType) ? (type as ContactType) : undefined,
    status: CONNECTION_STATUSES.includes(status as ConnectionStatus) ? (status as ConnectionStatus) : undefined,
    due: firstParam(sp.due) === "1",
    page,
  });
  const filtered = Object.keys(sp).some((k) => k !== "page");
  const today = ymd();

  if (rows.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={<Users className="size-6" />}
          title={filtered ? "No contacts match" : "Your network is empty"}
          description={filtered ? "Try a different search or clear the filters." : "Add recruiters, hiring managers and referrals, then log every conversation."}
          action={
            !filtered && (
              <ContactDialog>
                <Button>
                  <Plus className="size-4" /> Add contact
                </Button>
              </ContactDialog>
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
            <ContactCard c={c} today={today} />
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
          <Skeleton className="h-10 w-full" />
        </Card>
      ))}
    </div>
  );
}

export default async function ContactsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const aiAvailable = await aiPlanAvailable();
  return (
    <>
      <PageHeader
        title="Recruiters & networking"
        description="Contacts, connection status and every conversation you've had."
        actions={
          <div className="flex flex-wrap gap-2">
            <BulkImportDialog kind="contacts" aiAvailable={aiAvailable}>
              <Button variant="secondary">
                <ClipboardPaste className="size-4" /> Paste from ChatGPT
              </Button>
            </BulkImportDialog>
            <ContactDialog>
              <Button>
                <Plus className="size-4" /> Add contact
              </Button>
            </ContactDialog>
          </div>
        }
      />
      <FilterBar
        placeholder="Search name, company, role…"
        filters={[
          { name: "type", label: "All types", options: CONTACT_TYPES.map((t) => ({ value: t, label: humanize(t) })) },
          { name: "status", label: "Any connection", options: CONNECTION_STATUSES.map((s) => ({ value: s, label: humanize(s) })) },
        ]}
        toggles={[{ name: "due", label: "Follow-ups due" }]}
      />
      <Suspense key={JSON.stringify(sp)} fallback={<ResultsSkeleton />}>
        <Results sp={sp} />
      </Suspense>
    </>
  );
}
