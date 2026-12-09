"use client";

import { FileUp, Loader2, Wand2 } from "lucide-react";
import { useRef, useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { importPlan, readPlanWithAI } from "@/actions/plan";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { WEEKDAY_LABELS } from "@/lib/constants";
import { parsePlanText, type PlanItem } from "@/lib/plan-parse";
import { fmtDay, ymd } from "@/lib/time";
import { cn } from "@/lib/utils";

type Row = PlanItem & { key: number; include: boolean };

const MAX_FILE = 300_000; // characters; plans are text, not documents
// Display Monday first.
const ORDER = [1, 2, 3, 4, 5, 6, 0];

type Schedule = "dates" | "weekly";

function Rows({ rows, setRows, schedule }: { rows: Row[]; setRows: (r: Row[]) => void; schedule: Schedule }) {
  const patch = (key: number, p: Partial<Row>) => setRows(rows.map((r) => (r.key === key ? { ...r, ...p } : r)));
  return (
    <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
      {rows.map((r) => (
        <li key={r.key} className={cn("space-y-2 px-3 py-3", !r.include && "bg-slate-50 opacity-60")}>
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={r.include}
              onChange={(e) => patch(r.key, { include: e.target.checked })}
              aria-label={`Include ${r.title}`}
              className="size-4 shrink-0 rounded border-slate-300 text-brand-600"
            />
            <div className="min-w-0 flex-1">
              <Input value={r.title} onChange={(e) => patch(r.key, { title: e.target.value })} maxLength={160} aria-label="Task" className="py-1.5" />
            </div>
            <div className="w-32 shrink-0">
              <Input type="time" value={r.time} onChange={(e) => patch(r.key, { time: e.target.value })} aria-label="Reminder time" className="py-1.5" />
            </div>
          </div>
          {schedule === "dates" && r.date ? (
            <p className="pl-6 text-xs font-medium text-slate-600">
              {WEEKDAY_LABELS[r.days[0] ?? 0]} {fmtDay(r.date)} <span className="font-normal text-slate-400">· one time</span>
            </p>
          ) : (
          <div className="flex flex-wrap items-center gap-1 pl-6">
            {ORDER.map((d) => {
              const on = r.days.includes(d);
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={on}
                  onClick={() =>
                    patch(r.key, { days: on ? r.days.filter((x) => x !== d) : [...r.days, d].sort((a, b) => a - b), assumed: false, date: "" })
                  }
                  className={cn(
                    "h-7 min-w-10 rounded-md border px-2 text-xs font-medium",
                    on ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white text-slate-500 hover:bg-slate-50",
                  )}
                >
                  {WEEKDAY_LABELS[d]}
                </button>
              );
            })}
            {r.assumed && <span className="ml-2 text-xs text-amber-700">No days in the plan, so every day is selected</span>}
          </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function ImportFlow({ hasPlan, aiAvailable, otherTaskCount, onDone }: { hasPlan: boolean; aiAvailable: boolean; otherTaskCount: number; onDone: () => void }) {
  const [text, setText] = useState("");
  const [title, setTitle] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [replace, setReplace] = useState(true);
  const [clearOthers, setClearOthers] = useState(false);
  const [schedule, setSchedule] = useState<Schedule>("dates");
  const [error, setError] = useState<string | undefined>();
  const [aiPending, startAI] = useTransition();
  const [saving, startSave] = useTransition();
  const file = useRef<HTMLInputElement>(null);
  const keyN = useRef(0);

  const toRows = (items: PlanItem[]): Row[] => items.map((i) => ({ ...i, key: keyN.current++, include: true }));

  async function onFile(f: File | undefined) {
    if (!f) return;
    if (f.size > MAX_FILE) return toast.error("That file is too large. Plans should be plain text.");
    if (/\.(pdf|docx?|pptx?|xlsx?|png|jpe?g)$/i.test(f.name)) return toast.error("Upload a text file (.txt or .md), or paste the text. Copy it from the document instead.");
    try {
      const t = await f.text();
      setText(t);
      if (!title.trim()) setTitle(f.name.replace(/\.[^.]+$/, "").slice(0, 120));
    } catch {
      toast.error("Couldn't read that file.");
    }
  }

  function preview() {
    setError(undefined);
    if (text.trim().length < 10) return setError("Paste your plan or upload a text file first.");
    const items = parsePlanText(text, ymd());
    if (!items.length) {
      setError("I couldn't find tasks in that text. Tasks should be bullets or lines like “09:00 Review jobs”, grouped under day headings such as “Monday”. Try “Read with AI” if it's enabled.");
      return;
    }
    setRows(toRows(items));
  }

  function readWithAI() {
    setError(undefined);
    startAI(async () => {
      const res = await readPlanWithAI(text);
      if (res.ok && res.data) setRows(toRows(res.data.items));
      else if (!res.ok) setError(res.error);
    });
  }

  function save() {
    const chosen = (rows ?? []).filter((r) => r.include && r.title.trim() && r.days.length);
    if (!chosen.length) return setError("Select at least one task with at least one day.");
    const fd = new FormData();
    fd.set("title", title);
    fd.set("sourceText", text);
    if (replace) fd.set("replace", "on");
    if (clearOthers) fd.set("clearOthers", "on");
    fd.set("schedule", schedule);
    fd.set("items", JSON.stringify(chosen.map((r) => ({ title: r.title.trim(), days: r.days, time: r.time, date: r.date }))));
    startSave(async () => {
      const res = await importPlan(fd);
      if (res.ok) {
        toast.success(`Plan saved. ${res.data?.added ?? chosen.length} tasks added to your routine.`);
        onDone();
      } else {
        setError(res.error);
        toast.error(res.error);
      }
    });
  }

  if (rows) {
    const n = rows.filter((r) => r.include).length;
    const dates = rows.filter((r) => r.date).map((r) => r.date).sort();
    const range = dates.length ? (dates[0] === dates[dates.length - 1] ? fmtDay(dates[0]!) : `${fmtDay(dates[0]!)} to ${fmtDay(dates[dates.length - 1]!)}`) : "";
    return (
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          Found <strong>{rows.length}</strong> tasks. Fix titles, times and days, and untick anything you don't want.
        </p>
        {dates.length > 0 && (
          <div role="radiogroup" aria-label="When should these tasks happen?" className="grid gap-2 sm:grid-cols-2">
            {(
              [
                ["dates", `Only on those dates (${range})`, "The plan is for these days. Nothing is added to other weeks."],
                ["weekly", "Repeat every week", "Each task repeats on its weekday, every week."],
              ] as const
            ).map(([value, label, hint]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={schedule === value}
                onClick={() => setSchedule(value)}
                className={cn(
                  "rounded-lg border px-3 py-2 text-left",
                  schedule === value ? "border-brand-600 bg-brand-50 ring-1 ring-brand-600" : "border-slate-300 bg-white hover:bg-slate-50",
                )}
              >
                <span className="block text-sm font-medium text-slate-900">{label}</span>
                <span className="block text-xs text-slate-500">{hint}</span>
              </button>
            ))}
          </div>
        )}
        <Rows rows={rows} setRows={setRows} schedule={schedule} />
        {otherTaskCount > 0 && (
          <Checkbox
            checked={clearOthers}
            onChange={(e) => setClearOthers(e.target.checked)}
            label={`Start fresh: remove my other ${otherTaskCount} routine ${otherTaskCount === 1 ? "task" : "tasks"} (like the starter routine)`}
          />
        )}
        {hasPlan && <Checkbox checked={replace} onChange={(e) => setReplace(e.target.checked)} label="Replace the tasks from my previous imported plan (tasks I added myself stay)" />}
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
            Add {n} {n === 1 ? "task" : "tasks"} to my routine
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Field label="Name this plan" hint="Optional. Helps you find it later.">
        <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="Weekly job-search plan" />
      </Field>
      <Field label="Paste your plan" error={error}>
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={10}
          maxLength={40_000}
          autoFocus
          placeholder={"Monday\n- 09:00 Review new job listings\n- 10:00 Send 5 applications\n\nTuesday\n- 14:00 Follow up on pending applications"}
        />
      </Field>
      <div className="flex flex-wrap items-center gap-2">
        <input ref={file} type="file" accept=".txt,.md,.markdown,.text,.csv,text/plain,text/markdown" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
        <Button variant="secondary" size="sm" onClick={() => file.current?.click()}>
          <FileUp className="size-4" /> Upload a .txt or .md file
        </Button>
        <span className="text-xs text-slate-500">The text is saved so the assistant can read it back to you.</span>
      </div>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        {aiAvailable && (
          <Button variant="secondary" onClick={readWithAI} loading={aiPending} disabled={text.trim().length < 10}>
            {aiPending ? <Loader2 className="size-4 animate-spin" /> : <Wand2 className="size-4" />} Read with AI
          </Button>
        )}
        <Button onClick={preview} disabled={aiPending}>
          Find tasks
        </Button>
      </div>
    </div>
  );
}

export function PlanImportDialog({ hasPlan, aiAvailable, otherTaskCount, children }: { hasPlan: boolean; aiAvailable: boolean; otherTaskCount: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <span className="contents" onClick={() => setOpen(true)}>
        {children}
      </span>
      <Modal open={open} onClose={() => setOpen(false)} title="Import a plan" description="Paste the plan you made in ChatGPT. You review everything before it's added." size="lg">
        <ImportFlow hasPlan={hasPlan} aiAvailable={aiAvailable} otherTaskCount={otherTaskCount} onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}
