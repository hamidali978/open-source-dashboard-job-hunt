"use client";

import { useState, type ReactNode } from "react";
import { saveApplication } from "@/actions/applications";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { APPLICATION_STATUSES, JOB_SOURCES } from "@/lib/constants";
import { ymd, ymdFromDate } from "@/lib/time";
import { humanize } from "@/lib/utils";
import { useActionForm } from "@/hooks/use-action-form";
import type { ApplicationRow } from "@/lib/data/applications";

function ApplicationForm({
  application,
  companyNames,
  onDone,
}: {
  application?: ApplicationRow;
  companyNames: string[];
  onDone: () => void;
}) {
  const { pending, onSubmit, error } = useActionForm((fd) => saveApplication(application?.id ?? null, fd), {
    success: application ? "Application updated" : "Application added",
    onSuccess: onDone,
  });
  const a = application;

  const hiddenError = ["location", "salary", "appliedDate", "followUpDate", "recruiterEmail", "recruiterLinkedin", "notes"].some((k) => error(k));

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Company *" error={error("company")}>
          <Input name="company" list="company-names" defaultValue={a?.company} required maxLength={120} error={error("company")} autoFocus />
          <datalist id="company-names">
            {companyNames.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </Field>
        <Field label="Job title *" error={error("title")}>
          <Input name="title" defaultValue={a?.title} required maxLength={160} error={error("title")} />
        </Field>
        <Field label="Job link" error={error("jobUrl")}>
          <Input name="jobUrl" type="url" inputMode="url" defaultValue={a?.jobUrl ?? ""} placeholder="https://" error={error("jobUrl")} />
        </Field>
        <Field label="Status" error={error("status")}>
          <Select name="status" defaultValue={a?.status ?? "APPLIED"}>
            {APPLICATION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {humanize(s)}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <details open={!!a || hiddenError} className="rounded-xl border border-slate-200 open:bg-slate-50/40">
        <summary className="cursor-pointer select-none px-4 py-2.5 text-sm font-medium text-slate-700">
          More details: salary, recruiter, dates, notes
        </summary>
        <div className="space-y-4 border-t border-slate-200 p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Location" error={error("location")}>
              <Input name="location" defaultValue={a?.location ?? ""} placeholder="Dubai, UAE" maxLength={120} />
            </Field>
            <Field label="Salary" error={error("salary")}>
              <Input name="salary" defaultValue={a?.salary ?? ""} placeholder="AED 25,000 / month" maxLength={120} />
            </Field>
            <Field label="Source">
              <Select name="source" defaultValue={a?.source ?? ""}>
                <option value="">Not set</option>
                {JOB_SOURCES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Applied on" error={error("appliedDate")} hint="Defaults to today">
              <Input name="appliedDate" type="date" defaultValue={a?.appliedDate ? ymdFromDate(a.appliedDate) : ""} max={ymd()} />
            </Field>
            <Field label="Follow up on" error={error("followUpDate")}>
              <Input name="followUpDate" type="date" defaultValue={a?.followUpDate ? ymdFromDate(a.followUpDate) : ""} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Recruiter name">
              <Input name="recruiterName" defaultValue={a?.recruiterName ?? ""} maxLength={120} />
            </Field>
            <Field label="Recruiter email" error={error("recruiterEmail")}>
              <Input name="recruiterEmail" type="email" defaultValue={a?.recruiterEmail ?? ""} error={error("recruiterEmail")} />
            </Field>
            <Field label="Recruiter phone">
              <Input name="recruiterPhone" type="tel" defaultValue={a?.recruiterPhone ?? ""} maxLength={40} />
            </Field>
            <Field label="Recruiter LinkedIn" error={error("recruiterLinkedin")}>
              <Input name="recruiterLinkedin" inputMode="url" defaultValue={a?.recruiterLinkedin ?? ""} error={error("recruiterLinkedin")} />
            </Field>
          </div>
          <Field label="Notes" error={error("notes")}>
            <Textarea name="notes" defaultValue={a?.notes ?? ""} rows={3} maxLength={5000} />
          </Field>
        </div>
      </details>

      <div className="flex justify-end gap-2 pt-1">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={pending}>
          {a ? "Save changes" : "Add application"}
        </Button>
      </div>
    </form>
  );
}

export function ApplicationDialog({
  application,
  companyNames,
  children,
}: {
  application?: ApplicationRow;
  companyNames: string[];
  /** Trigger element (e.g. a <Button>); clicks bubble up to open the dialog. */
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <span className="contents" onClick={() => setOpen(true)}>
        {children}
      </span>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={application ? "Edit application" : "Add application"}
        description={application ? `${application.company} — ${application.title}` : undefined}
        size="lg"
      >
        <ApplicationForm application={application} companyNames={companyNames} onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}
