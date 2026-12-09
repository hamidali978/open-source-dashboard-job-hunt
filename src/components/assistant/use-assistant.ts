"use client";

import { useState } from "react";
import { toast } from "sonner";
import { sendAssistantMessage } from "@/actions/assistant";
import type { ActionResult } from "@/lib/action";
import type { AssistantMsg } from "@/lib/ai/types";

/** Client state for the thread: optimistic user bubble, pending indicator, error toasts. */
export function useAssistant(initial: AssistantMsg[]) {
  const [messages, setMessages] = useState<AssistantMsg[]>(initial);
  const [pending, setPending] = useState(false);

  /** Resolves true when the assistant answered. */
  async function send(fd: FormData, optimisticLabel: string): Promise<boolean> {
    if (pending) return false;
    setPending(true);
    const tempId = `tmp-${Date.now()}`;
    setMessages((m) => [
      ...m,
      { id: tempId, role: "USER", task: String(fd.get("task") ?? "chat"), content: optimisticLabel, provider: null, createdAt: new Date().toISOString() },
    ]);

    let res: ActionResult<{ messages: AssistantMsg[] }>;
    try {
      res = await sendAssistantMessage(fd);
    } catch {
      res = { ok: false, error: "Network error. Please try again." };
    }

    setMessages((m) => m.filter((x) => x.id !== tempId));
    setPending(false);

    if (res.ok && res.data) {
      const added = res.data.messages;
      setMessages((m) => [...m, ...added]);
      return true;
    }
    const firstField = !res.ok && res.fieldErrors ? Object.values(res.fieldErrors).flat()[0] : undefined;
    toast.error(firstField ?? (res.ok ? "No response received." : res.error));
    return false;
  }

  return { messages, setMessages, pending, send };
}
