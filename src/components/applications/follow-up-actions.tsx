"use client";

import { Check, Clock } from "lucide-react";
import { useTransition } from "react";
import { resolveFollowUp } from "@/actions/followups";
import { Button } from "@/components/ui/button";
import { runAction } from "@/hooks/use-action-form";

/** Done / snooze controls for an application or contact follow-up. */
export function FollowUpActions({ kind, id }: { kind: "application" | "contact"; id: string }) {
  const [pending, start] = useTransition();
  const run = (days: number | null, msg: string) => start(async () => void (await runAction(() => resolveFollowUp(kind, id, days), msg)));
  return (
    <div className="flex shrink-0 items-center gap-1">
      <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(null, "Follow-up cleared")} title="Mark as done">
        <Check className="size-3.5" /> Done
      </Button>
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(2, "Snoozed 2 days")} title="Snooze 2 days">
        <Clock className="size-3.5" /> +2d
      </Button>
    </div>
  );
}
