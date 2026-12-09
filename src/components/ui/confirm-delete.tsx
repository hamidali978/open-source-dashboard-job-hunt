"use client";

import { Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import type { ActionResult } from "@/lib/action";
import { runAction } from "@/hooks/use-action-form";
import { Button } from "./button";
import { Modal } from "./modal";

export function ConfirmDelete({
  name,
  onConfirm,
  success = "Deleted",
  description = "This can't be undone.",
  afterDelete,
  trigger,
}: {
  name: string;
  onConfirm: () => Promise<ActionResult>;
  success?: string;
  description?: string;
  afterDelete?: () => void;
  trigger?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();

  return (
    <>
      {trigger ? (
        <span className="contents" onClick={() => setOpen(true)}>
          {trigger}
        </span>
      ) : (
        <Button variant="ghost" size="icon" aria-label={`Delete ${name}`} onClick={() => setOpen(true)} className="hover:text-rose-600">
          <Trash2 className="size-4" />
        </Button>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title={`Delete “${name}”?`} description={description} size="sm">
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            loading={pending}
            onClick={() =>
              start(async () => {
                if (await runAction(onConfirm, success)) {
                  setOpen(false);
                  afterDelete?.();
                }
              })
            }
          >
            Delete
          </Button>
        </div>
      </Modal>
    </>
  );
}
