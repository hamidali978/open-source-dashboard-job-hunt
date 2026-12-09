"use client";

import { useState, type ReactNode } from "react";
import { Modal } from "@/components/ui/modal";
import { InteractionLog } from "./interaction-log";

type Item = { id: string; channel: string; summary: string; occurredAt: Date };

/** Opens a contact's communication history. Interactions are fetched by the parent route, so we lazy-load via the page. */
export function ContactHistoryDialog({
  contactId,
  name,
  interactions,
  children,
}: {
  contactId: string;
  name: string;
  interactions: Item[];
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <span className="contents" onClick={() => setOpen(true)}>
        {children}
      </span>
      <Modal open={open} onClose={() => setOpen(false)} title={`Communication with ${name}`} size="lg">
        <InteractionLog contactId={contactId} interactions={interactions} />
      </Modal>
    </>
  );
}
