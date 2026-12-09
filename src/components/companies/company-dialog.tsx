"use client";

import { useState, type ReactNode } from "react";
import { saveCompany } from "@/actions/companies";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { PRIORITIES } from "@/lib/constants";
import { humanize } from "@/lib/utils";
import { useActionForm } from "@/hooks/use-action-form";
import type { CompanyRow } from "@/lib/data/companies";

function CompanyForm({ company, onDone }: { company?: CompanyRow; onDone: () => void }) {
  const { pending, onSubmit, error } = useActionForm((fd) => saveCompany(company?.id ?? null, fd), {
    success: company ? "Company updated" : "Company added",
    onSuccess: onDone,
  });
  const c = company;
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Company name *" error={error("name")} className="sm:col-span-2">
          <Input name="name" defaultValue={c?.name} required maxLength={120} error={error("name")} autoFocus />
        </Field>
        <Field label="Industry">
          <Input name="industry" defaultValue={c?.industry ?? ""} maxLength={120} placeholder="Fintech, Real estate…" />
        </Field>
        <Field label="Location">
          <Input name="location" defaultValue={c?.location ?? "Dubai, UAE"} maxLength={120} />
        </Field>
        <Field label="Website" error={error("website")}>
          <Input name="website" inputMode="url" defaultValue={c?.website ?? ""} placeholder="example.com" error={error("website")} />
        </Field>
        <Field label="Careers page" error={error("careersUrl")}>
          <Input name="careersUrl" inputMode="url" defaultValue={c?.careersUrl ?? ""} error={error("careersUrl")} />
        </Field>
        <Field label="LinkedIn" error={error("linkedin")}>
          <Input name="linkedin" inputMode="url" defaultValue={c?.linkedin ?? ""} error={error("linkedin")} />
        </Field>
        <Field label="Priority">
          <Select name="priority" defaultValue={c?.priority ?? "MEDIUM"}>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {humanize(p)}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Research notes" error={error("notes")}>
        <Textarea name="notes" defaultValue={c?.notes ?? ""} rows={5} maxLength={5000} placeholder="Culture, tech stack, hiring contacts, salary bands…" />
      </Field>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={pending}>
          {c ? "Save changes" : "Add company"}
        </Button>
      </div>
    </form>
  );
}

export function CompanyDialog({ company, children }: { company?: CompanyRow; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <span className="contents" onClick={() => setOpen(true)}>
        {children}
      </span>
      <Modal open={open} onClose={() => setOpen(false)} title={company ? "Edit company" : "Add company"} size="lg">
        <CompanyForm company={company} onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}
