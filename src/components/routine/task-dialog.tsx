"use client";

import { useState, type ReactNode } from "react";
import type { Recurrence } from "@prisma/client";
import { saveTask } from "@/actions/routine";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { RECURRENCES, RECURRENCE_LABEL, WEEKDAY_LABELS } from "@/lib/constants";
import { ymdFromDate } from "@/lib/time";
import { useActionForm } from "@/hooks/use-action-form";
import type { RoutineTaskRow } from "@/lib/data/routine";

function TaskForm({ task, onDone }: { task?: RoutineTaskRow; onDone: () => void }) {
  const [recurrence, setRecurrence] = useState<Recurrence>(task?.recurrence ?? "WEEKDAYS");
  const { pending, onSubmit, error } = useActionForm((fd) => saveTask(task?.id ?? null, fd), {
    success: task ? "Task updated" : "Task added",
    onSuccess: onDone,
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <Field label="Task *" error={error("title")}>
        <Input name="title" defaultValue={task?.title} required maxLength={160} error={error("title")} autoFocus />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Repeats">
          <Select name="recurrence" value={recurrence} onChange={(e) => setRecurrence(e.target.value as Recurrence)}>
            {RECURRENCES.map((r) => (
              <option key={r} value={r}>
                {RECURRENCE_LABEL[r]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Reminder time (Dubai)" error={error("remindAt")} hint="Optional: alerts you if not done">
          <Input name="remindAt" type="time" defaultValue={task?.remindAt ?? ""} />
        </Field>
      </div>

      {recurrence === "CUSTOM" && (
        <fieldset>
          <legend className="mb-1 text-sm font-medium text-slate-700">On these days</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {WEEKDAY_LABELS.map((d, i) => (
              <Checkbox key={d} name="daysOfWeek" value={i} label={d} defaultChecked={task?.daysOfWeek.includes(i)} />
            ))}
          </div>
          {error("daysOfWeek") && <p role="alert" className="mt-1 text-xs font-medium text-rose-600">{error("daysOfWeek")}</p>}
        </fieldset>
      )}
      {recurrence === "ONCE" && (
        <Field label="Date" error={error("onceDate")}>
          <Input name="onceDate" type="date" defaultValue={task?.onceDate ? ymdFromDate(task.onceDate) : ""} error={error("onceDate")} />
        </Field>
      )}

      <Field label="Notes" error={error("notes")}>
        <Textarea name="notes" defaultValue={task?.notes ?? ""} rows={2} maxLength={500} />
      </Field>
      <Checkbox name="active" defaultChecked={task?.active ?? true} label="Active" />

      <div className="flex justify-end gap-2 pt-1">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={pending}>
          {task ? "Save changes" : "Add task"}
        </Button>
      </div>
    </form>
  );
}

export function TaskDialog({ task, children }: { task?: RoutineTaskRow; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <span className="contents" onClick={() => setOpen(true)}>
        {children}
      </span>
      <Modal open={open} onClose={() => setOpen(false)} title={task ? "Edit routine task" : "Add routine task"}>
        <TaskForm task={task} onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}
