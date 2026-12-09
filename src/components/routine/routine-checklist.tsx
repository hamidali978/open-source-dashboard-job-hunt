"use client";

import { Bell, Check } from "lucide-react";
import { useOptimistic, useTransition } from "react";
import { toggleTask } from "@/actions/routine";
import { runAction } from "@/hooks/use-action-form";
import { cn } from "@/lib/utils";

type Item = { id: string; title: string; notes: string | null; remindAt: string | null; done: boolean };

export function RoutineChecklist({ items, date, readOnly = false }: { items: Item[]; date: string; readOnly?: boolean }) {
  const [, start] = useTransition();
  const [optimistic, setOptimistic] = useOptimistic(items, (state, change: { id: string; done: boolean }) =>
    state.map((i) => (i.id === change.id ? { ...i, done: change.done } : i)),
  );

  return (
    <ul className="divide-y divide-slate-100">
      {optimistic.map((i) => (
        <li key={i.id}>
          <button
            type="button"
            disabled={readOnly}
            aria-pressed={i.done}
            onClick={() =>
              start(async () => {
                setOptimistic({ id: i.id, done: !i.done });
                await runAction(() => toggleTask(i.id, date, !i.done));
              })
            }
            className="flex w-full items-start gap-3 px-5 py-3 text-left transition-colors hover:bg-slate-50 disabled:cursor-default disabled:hover:bg-transparent"
          >
            <span
              className={cn(
                "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors",
                i.done ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-300 bg-white",
              )}
            >
              {i.done && <Check className="size-3.5" strokeWidth={3} />}
            </span>
            <span className="min-w-0 flex-1">
              <span className={cn("block text-sm", i.done ? "text-slate-400 line-through" : "font-medium text-slate-900")}>{i.title}</span>
              {i.notes && <span className="mt-0.5 block text-xs text-slate-500">{i.notes}</span>}
            </span>
            {i.remindAt && (
              <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 text-xs tabular-nums text-slate-400">
                <Bell className="size-3" /> {i.remindAt}
              </span>
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}
