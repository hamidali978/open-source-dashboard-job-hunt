"use client";

import type { ApplicationStatus } from "@prisma/client";
import { useTransition } from "react";
import { setApplicationStatus } from "@/actions/applications";
import { runAction } from "@/hooks/use-action-form";
import { APPLICATION_STATUSES, STATUS_STYLES } from "@/lib/constants";
import { cn, humanize } from "@/lib/utils";

/** Inline status changer: styled as a badge, updates via server action. */
export function StatusSelect({ id, status }: { id: string; status: ApplicationStatus }) {
  const [pending, start] = useTransition();
  return (
    <select
      aria-label="Change status"
      value={status}
      disabled={pending}
      onChange={(e) => {
        const next = e.target.value as ApplicationStatus;
        start(async () => {
          await runAction(() => setApplicationStatus(id, next), `Moved to ${humanize(next)}`);
        });
      }}
      className={cn(
        "cursor-pointer appearance-none rounded-full py-0.5 pl-2.5 pr-2.5 text-xs font-medium ring-1 ring-inset focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
        STATUS_STYLES[status],
        pending && "opacity-60",
      )}
    >
      {APPLICATION_STATUSES.map((s) => (
        <option key={s} value={s}>
          {humanize(s)}
        </option>
      ))}
    </select>
  );
}
