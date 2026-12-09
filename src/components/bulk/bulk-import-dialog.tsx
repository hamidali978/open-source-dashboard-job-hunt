"use client";

import { FileUp, Loader2, Wand2 } from "lucide-react";
import { useRef, useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { importBulk, readBulkWithAI } from "@/actions/bulk";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { BULK_REQUIRED, parseBulk, type BulkKind, type BulkRow } from "@/lib/bulk-parse";
import { cn } from "@/lib/utils";

type Row = { key: string; include: boolean; v: BulkRow };

type Cfg = {
  title: string;
  noun: [string, string];
  hint: string;
  placeholder: string;
  /** Editable fields: [field, label] */
  main: [string, string][];
  extra: [string, string][];
  /** Saved even though they aren't shown as inputs. */
  kept: [string, string][];
};

const CFG: Record<BulkKind, Cfg> = {
  jobs: {
    title: "Paste jobs",
    noun: ["job", "jobs"],
    hint: "Ask ChatGPT for a list or table of jobs, then paste it here.",
    placeholder: "1. Backend Engineer — Careem — Dubai\n2. Full Stack Developer — Property Finder — Dubai Media City\n\nor a table with Job Title, Company, Location and Link columns",
    main: [["title", "Job title"], ["company", "Company"]],
    extra: [["location", "Location"], ["jobUrl", "Link"]],
    kept: [["source", "Source"], ["salary", "Salary"], ["notes", "Notes"]],
  },
  companies: {
    title: "Paste companies",
    noun: ["company", "companies"],
    hint: "Paste a list or table of target companies.",
    placeholder: "- Careem — Super app, Dubai\n- Tabby — Fintech\n- Arabian Business Systems — Software house, Deira",
    main: [["name", "Company"], ["industry", "Industry"]],
    extra: [["location", "Location"], ["website", "Website"]],
    kept: [["linkedin", "LinkedIn"], ["careersUrl", "Careers"], ["priority", "Priority"], ["notes", "Notes"]],
  },
  contacts: {
    title: "Paste recruiters and contacts",
    noun: ["contact", "contacts"],
    hint: "Paste people with their role, company or LinkedIn link.",
    placeholder: "1. Fatima Al Mansoori — Talent Partner at Careem — https://linkedin.com/in/fatima\n2. Rohan Mehta, Technical Recruiter, Tabby",
    main: [["name", "Name"], ["role", "Role"]],
    extra: [["company", "Company"], ["linkedin", "LinkedIn"]],
    kept: [["email", "Email"], ["phone", "Phone"], ["type", "Type"], ["notes", "Notes"]],
  },
};

const MAX_FILE = 300_000;
let seq = 0;
const toRows = (rows: BulkRow[]): Row[] => rows.map((v) => ({ key: `r${seq++}`, include: true, v }));

function Rows({ kind, rows, setRows }: { kind: BulkKind; rows: Row[]; setRows: (r: Row[]) => void }) {
  const cfg = CFG[kind];
  const patch = (key: string, p: Partial<Row>) => setRows(rows.map((r) => (r.key === key ? { ...r, ...p } : r)));
  const setField = (r: Row, f: string, value: string) => patch(r.key, { v: { ...r.v, [f]: value } });
  const missing = (r: Row, f: string) => BULK_REQUIRED[kind].includes(f) && !r.v[f]?.trim();
  return (
    <ul className="max-h-[50vh] divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
      {rows.map((r) => {
        const kept = cfg.kept.filter(([f]) => r.v[f]).map(([f, l]) => `${l}: ${r.v[f]}`);
        return (
          <li key={r.key} className={cn("space-y-2 px-3 py-3", !r.include && "bg-slate-50 opacity-60")}>
            <div className="flex items-start gap-2">
              <input
                type="checkbox"
                checked={r.include}
                onChange={(e) => patch(r.key, { include: e.target.checked })}
                aria-label={`Include ${r.v[cfg.main[0]![0]] ?? "row"}`}
                className="mt-2.5 size-4 shrink-0 rounded border-slate-300 accent-brand-600"
              />
              <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
                {[...cfg.main, ...cfg.extra].map(([f, label]) => (
                  <div key={f} className="min-w-0">
                    <Input
                      value={r.v[f] ?? ""}
                      onChange={(e) => setField(r, f, e.target.value)}
                      placeholder={label}
                      aria-label={label}
                      maxLength={f === "jobUrl" || f === "website" || f === "linkedin" ? 500 : 160}
                      error={r.include && missing(r, f) ? `${label} is required` : undefined}
                      className="py-1.5"
                    />
                  </div>
                ))}
              </div>
            </div>
            {kept.length > 0 && (
              <p className="truncate pl-6 text-xs text-slate-500" title={kept.join(" · ")}>
                Also saved: {kept.join(" · ")}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Flow({ kind, aiAvailable, onDone }: { kind: BulkKind; aiAvailable: boolean; onDone: () => void }) {
  const cfg = CFG[kind];
  const [text, setText] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [status, setStatus] = useState<"WISHLIST" | "APPLIED">("WISHLIST");
  const [addCompanies, setAddCompanies] = useState(true);
  const [error, setError] = useState<string | undefined>();
  const [aiPending, startAI] = useTransition();
  const [saving, startSave] = useTransition();
  const file = useRef<HTMLInputElement>(null);

  async function onFile(f: File | undefined) {
    if (!f) return;
    if (f.size > MAX_FILE) return toast.error("That file is too large. Paste the text instead.");
    if (/\.(pdf|docx?|xlsx?|pptx?|png|jpe?g)$/i.test(f.name)) return toast.error("Upload a text or CSV file, or copy the text out of the document and paste it.");
    try {
      setText(await f.text());
    } catch {
      toast.error("Couldn't read that file.");
    }
  }

  function preview() {
    setError(undefined);
    if (text.trim().length < 3) return setError("Paste the text first.");
    const found = parseBulk(kind, text);
    if (!found.length) {
      setError(`I couldn't find any ${cfg.noun[1]} in that text. Try “Read with AI” if it's enabled, or paste one per line, like the example.`);
      return;
    }
    setRows(toRows(found));
  }

  function readWithAI() {
    setError(undefined);
    startAI(async () => {
      const res = await readBulkWithAI(kind, text);
      if (res.ok && res.data) setRows(toRows(res.data.rows));
      else if (!res.ok) setError(res.error);
    });
  }

  const chosen = (rows ?? []).filter((r) => r.include && BULK_REQUIRED[kind].every((f) => r.v[f]?.trim()));

  function save() {
    if (!chosen.length) return setError(`Select at least one ${cfg.noun[0]} with all required fields.`);
    const fd = new FormData();
    fd.set("rows", JSON.stringify(chosen.map((r) => r.v)));
    if (kind === "jobs") {
      fd.set("status", status);
      if (addCompanies) fd.set("addCompanies", "on");
    }
    startSave(async () => {
      const res = await importBulk(kind, fd);
      if (res.ok && res.data) {
        const d = res.data;
        const parts = [`Added ${d.added} ${d.added === 1 ? cfg.noun[0] : cfg.noun[1]}`];
        if (d.companiesAdded) parts.push(`${d.companiesAdded} new ${d.companiesAdded === 1 ? "company" : "companies"}`);
        if (d.skipped) parts.push(`${d.skipped} already tracked, skipped`);
        toast.success(parts.join(". ") + ".");
        onDone();
      } else if (!res.ok) {
        setError(res.error);
        toast.error(res.error);
      }
    });
  }

  if (rows) {
    const n = chosen.length;
    return (
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          Found <strong>{rows.length}</strong> {rows.length === 1 ? cfg.noun[0] : cfg.noun[1]}. Fix anything that's wrong and untick what you don't want.
        </p>
        {kind === "jobs" && (
          <div role="radiogroup" aria-label="Save these jobs as" className="grid gap-2 sm:grid-cols-2">
            {(
              [
                ["WISHLIST", "Wishlist", "Jobs to apply to. No follow-up date yet."],
                ["APPLIED", "Already applied", "Applied today, follow-up in 7 days."],
              ] as const
            ).map(([value, label, hint]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={status === value}
                onClick={() => setStatus(value)}
                className={cn("rounded-lg border px-3 py-2 text-left", status === value ? "border-brand-600 bg-brand-50 ring-1 ring-brand-600" : "border-slate-300 bg-white hover:bg-slate-50")}
              >
                <span className="block text-sm font-medium text-slate-900">{label}</span>
                <span className="block text-xs text-slate-500">{hint}</span>
              </button>
            ))}
          </div>
        )}
        <Rows kind={kind} rows={rows} setRows={setRows} />
        {kind === "jobs" && <Checkbox checked={addCompanies} onChange={(e) => setAddCompanies(e.target.checked)} label="Also add new companies to my target list" />}
        <p className="text-xs text-slate-500">{kind === "companies" ? "Companies" : kind === "contacts" ? "People" : "Jobs"} you already track are skipped, not duplicated.</p>
        {error && (
          <p role="alert" className="text-sm font-medium text-rose-600">
            {error}
          </p>
        )}
        <div className="flex justify-between gap-2 pt-1">
          <Button variant="secondary" onClick={() => setRows(null)}>
            Back
          </Button>
          <Button onClick={save} loading={saving} disabled={n === 0}>
            Add {n} {n === 1 ? cfg.noun[0] : cfg.noun[1]}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Field label="Paste the text" hint={cfg.hint} error={error}>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={10} maxLength={40_000} autoFocus placeholder={cfg.placeholder} />
      </Field>
      <div className="flex flex-wrap items-center gap-2">
        <input ref={file} type="file" accept=".txt,.md,.csv,.tsv,text/plain,text/csv,text/markdown" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
        <Button variant="secondary" size="sm" onClick={() => file.current?.click()}>
          <FileUp className="size-4" /> Upload .txt, .md or .csv
        </Button>
        <span className="text-xs text-slate-500">Tables, CSV, numbered lists and “Label: value” blocks all work.</span>
      </div>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        {aiAvailable && (
          <Button variant="secondary" onClick={readWithAI} loading={aiPending} disabled={text.trim().length < 3}>
            {aiPending ? <Loader2 className="size-4 animate-spin" /> : <Wand2 className="size-4" />} Read with AI
          </Button>
        )}
        <Button onClick={preview} disabled={aiPending}>
          Find {cfg.noun[1]}
        </Button>
      </div>
    </div>
  );
}

export function BulkImportDialog({ kind, aiAvailable, children }: { kind: BulkKind; aiAvailable: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const cfg = CFG[kind];
  return (
    <>
      <span className="contents" onClick={() => setOpen(true)}>
        {children}
      </span>
      <Modal open={open} onClose={() => setOpen(false)} title={cfg.title} description="Paste text from ChatGPT. You check everything before it's saved." size="lg">
        <Flow kind={kind} aiAvailable={aiAvailable} onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}
