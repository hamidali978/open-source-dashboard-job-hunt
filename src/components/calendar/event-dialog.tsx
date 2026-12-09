"use client";

import { useState, type ReactNode } from "react";
import { saveEvent } from "@/actions/events";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { EVENT_TYPES } from "@/lib/constants";
import { toLocalInput } from "@/lib/time";
import { humanize } from "@/lib/utils";
import { useActionForm } from "@/hooks/use-action-form";
import type { EventRow } from "@/lib/data/events";

function EventForm({
  event,
  applications,
  defaultDate,
  onDone,
}: {
  event?: EventRow;
  applications: { id: string; label: string }[];
  defaultDate?: string;
  onDone: () => void;
}) {
  const { pending, onSubmit, error } = useActionForm((fd) => saveEvent(event?.id ?? null, fd), {
    success: event ? "Event updated" : "Event added",
    onSuccess: onDone,
  });
  const start = event ? toLocalInput(event.startsAt) : defaultDate ? `${defaultDate}T10:00` : "";
  const end = event?.endsAt ? toLocalInput(event.endsAt) : "";
  // Keep the currently linked application selectable even if it's no longer "active".
  const options =
    event?.application && !applications.some((a) => a.id === event.application!.id)
      ? [{ id: event.application.id, label: `${event.application.company} — ${event.application.title}` }, ...applications]
      : applications;

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <Field label="Title *" error={error("title")}>
        <Input name="title" defaultValue={event?.title} required maxLength={160} error={error("title")} placeholder="Interview with Emirates NBD" autoFocus />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Type">
          <Select name="type" defaultValue={event?.type ?? "INTERVIEW"}>
            {EVENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {humanize(t)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Linked application" error={error("applicationId")}>
          <Select name="applicationId" defaultValue={event?.applicationId ?? ""}>
            <option value="">None</option>
            {options.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Starts (Dubai time) *" error={error("startsAt")}>
          <Input name="startsAt" type="datetime-local" defaultValue={start} required error={error("startsAt")} />
        </Field>
        <Field label="Ends" error={error("endsAt")}>
          <Input name="endsAt" type="datetime-local" defaultValue={end} error={error("endsAt")} />
        </Field>
      </div>
      <Field label="Location / meeting link">
        <Input name="location" defaultValue={event?.location ?? ""} maxLength={300} placeholder="DIFC, Gate Village 3 · or Zoom/Teams link" />
      </Field>
      <Field label="Notes" error={error("notes")}>
        <Textarea name="notes" defaultValue={event?.notes ?? ""} rows={3} maxLength={2000} />
      </Field>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={pending}>
          {event ? "Save changes" : "Add event"}
        </Button>
      </div>
    </form>
  );
}

export function EventDialog({
  event,
  applications,
  defaultDate,
  children,
}: {
  event?: EventRow;
  applications: { id: string; label: string }[];
  defaultDate?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <span className="contents" onClick={() => setOpen(true)}>
        {children}
      </span>
      <Modal open={open} onClose={() => setOpen(false)} title={event ? "Edit event" : "Add meeting / interview"}>
        <EventForm event={event} applications={applications} defaultDate={defaultDate} onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}
