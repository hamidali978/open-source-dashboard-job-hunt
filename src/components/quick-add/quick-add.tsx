"use client";

import { Briefcase } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { quickAddJob, quickLogOutreach } from "@/actions/quick";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Linkedin } from "@/components/ui/icons";
import { Modal } from "@/components/ui/modal";
import { useActionForm } from "@/hooks/use-action-form";
import { parseJobInput, parsePersonInput } from "@/lib/quick-parse";
import { cn } from "@/lib/utils";

type Tab = "job" | "outreach";
const EVENT = "quick-add:open";

/** Open the quick-add dialog from anywhere (buttons, shortcuts). */
export function openQuickAdd(tab: Tab = "job") {
  window.dispatchEvent(new CustomEvent<Tab>(EVENT, { detail: tab }));
}

function Segmented<T extends string>({
  name,
  value,
  onChange,
  options,
}: {
  name: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div role="radiogroup" className="inline-flex w-full rounded-lg border border-slate-300 bg-slate-100 p-0.5">
      <input type="hidden" name={name} value={value} />
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
            value === o.value ? "bg-white text-night-900 shadow-sm" : "text-slate-600 hover:text-slate-900",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function JobForm({ onDone }: { onDone: () => void }) {
  const [paste, setPaste] = useState("");
  const [company, setCompany] = useState("");
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState<"APPLIED" | "WISHLIST">("APPLIED");
  const parsed = useMemo(() => parseJobInput(paste), [paste]);
  const touched = useRef({ company: false, title: false });

  const { pending, onSubmit, error } = useActionForm(quickAddJob, {
    success: "Job added. Follow-up set for 7 days from now.",
    onSuccess: onDone,
  });

  function onPaste(v: string) {
    setPaste(v);
    const p = parseJobInput(v);
    if (!touched.current.company) setCompany(p.company);
    if (!touched.current.title) setTitle(p.title);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <Field label="Paste the job link or title" hint="e.g. a LinkedIn job link, or “Finance Manager at Emaar”">
        <Textarea value={paste} onChange={(e) => onPaste(e.target.value)} rows={2} autoFocus placeholder="https://www.linkedin.com/jobs/view/…" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Company" error={error("company")}>
          <Input
            name="company"
            value={company}
            onChange={(e) => {
              touched.current.company = true;
              setCompany(e.target.value);
            }}
            maxLength={120}
            error={error("company")}
          />
        </Field>
        <Field label="Job title" error={error("title")}>
          <Input
            name="title"
            value={title}
            onChange={(e) => {
              touched.current.title = true;
              setTitle(e.target.value);
            }}
            maxLength={160}
            error={error("title")}
          />
        </Field>
      </div>
      <input type="hidden" name="jobUrl" value={parsed.jobUrl} />
      <input type="hidden" name="source" value={parsed.source} />
      <input type="hidden" name="location" value={parsed.location} />
      {parsed.jobUrl && (
        <p className="text-xs text-slate-500">
          Link saved{parsed.source ? ` · source: ${parsed.source}` : ""}.
        </p>
      )}
      <Segmented
        name="status"
        value={status}
        onChange={setStatus}
        options={[
          { value: "APPLIED", label: "I applied" },
          { value: "WISHLIST", label: "Save for later" },
        ]}
      />
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={pending}>
          Add job
        </Button>
      </div>
    </form>
  );
}

function OutreachForm({ onDone }: { onDone: () => void }) {
  const [person, setPerson] = useState("");
  const [stage, setStage] = useState<"request" | "message" | "reply">("request");
  const parsed = useMemo(() => parsePersonInput(person), [person]);

  const { pending, onSubmit, error } = useActionForm(
    async (fd) => {
      const res = await quickLogOutreach(fd);
      if (res.ok && res.data) toast.success(res.data.created ? `Added ${res.data.name} and logged it` : `Logged for ${res.data.name}`);
      return res.ok ? { ok: true as const } : res;
    },
    { onSuccess: onDone },
  );

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <Field
        label="Who did you contact on LinkedIn?"
        error={error("person")}
        hint={parsed.linkedin && parsed.name ? `We'll save “${parsed.name}” with their profile link.` : "Paste their profile link, or just type the name."}
      >
        <Input name="person" value={person} onChange={(e) => setPerson(e.target.value)} autoFocus error={error("person")} placeholder="linkedin.com/in/… or a name" />
      </Field>
      <Segmented
        name="stage"
        value={stage}
        onChange={setStage}
        options={[
          { value: "request", label: "Sent request" },
          { value: "message", label: "Sent message" },
          { value: "reply", label: "They replied" },
        ]}
      />
      <Field label="What was it about? (optional)">
        <Textarea name="note" rows={2} maxLength={2000} placeholder="Asked about the Finance Manager opening" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Company (optional)" error={error("company")}>
          <Input name="company" maxLength={120} />
        </Field>
        <Field label="They are a">
          <Select name="type" defaultValue="RECRUITER">
            <option value="RECRUITER">Recruiter</option>
            <option value="HIRING_MANAGER">Hiring manager</option>
            <option value="REFERRAL">Referral</option>
            <option value="PEER">Peer</option>
            <option value="OTHER">Other</option>
          </Select>
        </Field>
      </div>
      <p className="text-xs text-slate-500">
        If they're already in your network, this adds to their history instead of creating a duplicate. A follow-up is set automatically.
      </p>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={pending}>
          Log outreach
        </Button>
      </div>
    </form>
  );
}

export function QuickAdd() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("job");

  useEffect(() => {
    const onOpen = (e: Event) => {
      setTab((e as CustomEvent<Tab>).detail ?? "job");
      setOpen(true);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.key.toLowerCase() !== "n") return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (document.querySelector("dialog[open]")) return;
      e.preventDefault();
      onOpen(new CustomEvent(EVENT, { detail: "job" }));
    };
    window.addEventListener(EVENT, onOpen);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(EVENT, onOpen);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const close = () => setOpen(false);
  return (
    <Modal open={open} onClose={close} title="Quick add" description="Two fields and you're done. Add the details later if you need them." size="md">
      <div className="mb-4 flex gap-1 border-b border-slate-200">
        {(
          [
            { id: "job", label: "Job", icon: Briefcase },
            { id: "outreach", label: "LinkedIn outreach", icon: Linkedin },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={cn(
              "-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium",
              tab === id ? "border-amber-500 text-night-900" : "border-transparent text-slate-500 hover:text-slate-800",
            )}
          >
            <Icon className="size-4" /> {label}
          </button>
        ))}
      </div>
      {tab === "job" ? <JobForm onDone={close} /> : <OutreachForm onDone={close} />}
    </Modal>
  );
}
