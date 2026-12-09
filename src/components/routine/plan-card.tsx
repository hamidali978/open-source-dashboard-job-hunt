"use client";

import { deletePlan } from "@/actions/plan";
import { ConfirmDelete } from "@/components/ui/confirm-delete";

export function PlanDelete({ id, title }: { id: string; title: string }) {
  return (
    <ConfirmDelete
      name={title}
      description="The saved plan text and the routine tasks created from it are removed. Tasks you added yourself stay."
      onConfirm={deletePlan.bind(null, id)}
      success="Plan removed"
    />
  );
}
