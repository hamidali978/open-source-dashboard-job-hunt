"use client";

import { useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/action";

/** Wires a server action to a <form>: pending state, field errors, toasts. */
export function useActionForm(
  action: (fd: FormData) => Promise<ActionResult>,
  opts: { success?: string; onSuccess?: () => void; resetOnSuccess?: boolean } = {},
) {
  const [pending, start] = useTransition();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | undefined>();

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    start(async () => {
      let res: ActionResult;
      try {
        res = await action(fd);
      } catch {
        res = { ok: false, error: "Network error. Please try again." };
      }
      if (res.ok) {
        setFieldErrors({});
        setFormError(undefined);
        if (opts.success) toast.success(opts.success);
        if (opts.resetOnSuccess) form.reset();
        opts.onSuccess?.();
      } else {
        setFieldErrors(res.fieldErrors ?? {});
        setFormError(res.error);
        toast.error(res.error);
      }
    });
  }

  return { pending, onSubmit, formError, error: (name: string) => fieldErrors[name]?.[0] };
}

/** Run a one-off server action with a toast (buttons, toggles, inline selects). */
export async function runAction(
  action: () => Promise<ActionResult>,
  success?: string,
): Promise<boolean> {
  try {
    const res = await action();
    if (res.ok) {
      if (success) toast.success(success);
      return true;
    }
    toast.error(res.error);
  } catch {
    toast.error("Network error. Please try again.");
  }
  return false;
}
