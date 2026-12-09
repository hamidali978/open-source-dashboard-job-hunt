"use client";

import type { ReactNode } from "react";
import { openQuickAdd } from "./quick-add";

/** Wrap any button: clicking it opens the quick-add dialog on the given tab. */
export function QuickAddTrigger({ tab = "job", children }: { tab?: "job" | "outreach"; children: ReactNode }) {
  return (
    <span className="contents" onClick={() => openQuickAdd(tab)}>
      {children}
    </span>
  );
}
