"use client";

import { MessageSquare, Trash2 } from "lucide-react";
import { useTransition } from "react";
import { addInteraction, deleteInteraction } from "@/actions/contacts";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { CHANNELS } from "@/lib/constants";
import { fmtDateTime, toLocalInput } from "@/lib/time";
import { humanize } from "@/lib/utils";
import { runAction, useActionForm } from "@/hooks/use-action-form";
import { Badge } from "@/components/ui/primitives";

type Item = { id: string; channel: string; summary: string; occurredAt: Date };

export function InteractionLog({ contactId, interactions }: { contactId: string; interactions: Item[] }) {
  const { pending, onSubmit, error } = useActionForm((fd) => addInteraction(contactId, fd), {
    success: "Interaction logged",
    resetOnSuccess: true,
  });
  const [deleting, start] = useTransition();

  return (
    <div className="space-y-6">
      <form onSubmit={onSubmit} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4" noValidate>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Channel">
            <Select name="channel" defaultValue="LINKEDIN">
              {CHANNELS.map((c) => (
                <option key={c} value={c}>
                  {humanize(c)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="When (Dubai time)">
            <Input name="occurredAt" type="datetime-local" defaultValue={toLocalInput(new Date())} />
          </Field>
          <Field label="Next follow-up" error={error("nextFollowUp")}>
            <Input name="nextFollowUp" type="date" />
          </Field>
        </div>
        <Field label="What was discussed? *" error={error("summary")}>
          <Textarea name="summary" rows={2} required maxLength={2000} error={error("summary")} placeholder="Sent intro message, they asked for my CV…" />
        </Field>
        <div className="flex justify-end">
          <Button type="submit" size="sm" loading={pending}>
            Log interaction
          </Button>
        </div>
      </form>

      {interactions.length === 0 ? (
        <p className="py-4 text-center text-sm text-slate-400">No communication logged yet.</p>
      ) : (
        <ol className="relative space-y-4 border-l border-slate-200 pl-5">
          {interactions.map((i) => (
            <li key={i.id} className="relative">
              <span className="absolute -left-[27px] top-1 flex size-4 items-center justify-center rounded-full bg-white ring-2 ring-slate-200">
                <MessageSquare className="size-2.5 text-slate-400" />
              </span>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className="bg-slate-100 text-slate-600 ring-slate-200">{humanize(i.channel)}</Badge>
                    <time className="text-xs text-slate-400">{fmtDateTime(i.occurredAt)}</time>
                  </div>
                  <p className="mt-1 whitespace-pre-line text-sm text-slate-700">{i.summary}</p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Delete entry"
                  disabled={deleting}
                  className="hover:text-rose-600"
                  onClick={() => start(async () => void (await runAction(() => deleteInteraction(i.id), "Entry deleted")))}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
