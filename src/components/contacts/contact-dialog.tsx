"use client";

import { useState, type ReactNode } from "react";
import { saveContact } from "@/actions/contacts";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { CONNECTION_STATUSES, CONTACT_TYPES } from "@/lib/constants";
import { ymdFromDate } from "@/lib/time";
import { humanize } from "@/lib/utils";
import { useActionForm } from "@/hooks/use-action-form";
import type { ContactRow } from "@/lib/data/contacts";

function ContactForm({ contact, onDone }: { contact?: ContactRow; onDone: () => void }) {
  const { pending, onSubmit, error } = useActionForm((fd) => saveContact(contact?.id ?? null, fd), {
    success: contact ? "Contact updated" : "Contact added",
    onSuccess: onDone,
  });
  const c = contact;
  const hiddenError = ["email", "linkedin", "nextFollowUp", "notes"].some((k) => error(k));
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name *" error={error("name")}>
          <Input name="name" defaultValue={c?.name} required maxLength={120} error={error("name")} autoFocus />
        </Field>
        <Field label="Type">
          <Select name="type" defaultValue={c?.type ?? "RECRUITER"}>
            {CONTACT_TYPES.map((t) => (
              <option key={t} value={t}>
                {humanize(t)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="LinkedIn profile" error={error("linkedin")}>
          <Input name="linkedin" inputMode="url" defaultValue={c?.linkedin ?? ""} placeholder="linkedin.com/in/…" error={error("linkedin")} />
        </Field>
        <Field label="Company">
          <Input name="company" defaultValue={c?.company ?? ""} maxLength={120} />
        </Field>
        <Field label="Connection status">
          <Select name="connectionStatus" defaultValue={c?.connectionStatus ?? "NOT_CONNECTED"}>
            {CONNECTION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {humanize(s)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Follow up on" error={error("nextFollowUp")}>
          <Input name="nextFollowUp" type="date" defaultValue={c?.nextFollowUp ? ymdFromDate(c.nextFollowUp) : ""} />
        </Field>
      </div>

      <details open={!!c || hiddenError} className="rounded-xl border border-slate-200 open:bg-slate-50/40">
        <summary className="cursor-pointer select-none px-4 py-2.5 text-sm font-medium text-slate-700">More details: role, email, phone, notes</summary>
        <div className="space-y-4 border-t border-slate-200 p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Role / title">
              <Input name="role" defaultValue={c?.role ?? ""} maxLength={120} />
            </Field>
            <Field label="Email" error={error("email")}>
              <Input name="email" type="email" defaultValue={c?.email ?? ""} error={error("email")} />
            </Field>
            <Field label="Phone / WhatsApp">
              <Input name="phone" type="tel" defaultValue={c?.phone ?? ""} maxLength={40} />
            </Field>
          </div>
          <Field label="Notes" error={error("notes")}>
            <Textarea name="notes" defaultValue={c?.notes ?? ""} rows={3} maxLength={5000} />
          </Field>
        </div>
      </details>

      <div className="flex justify-end gap-2 pt-1">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={pending}>
          {c ? "Save changes" : "Add contact"}
        </Button>
      </div>
    </form>
  );
}

export function ContactDialog({ contact, children }: { contact?: ContactRow; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <span className="contents" onClick={() => setOpen(true)}>
        {children}
      </span>
      <Modal open={open} onClose={() => setOpen(false)} title={contact ? "Edit contact" : "Add contact"} size="lg">
        <ContactForm contact={contact} onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}
