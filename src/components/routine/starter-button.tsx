"use client";

import { Compass } from "lucide-react";
import { useTransition } from "react";
import { addStarterRoutine } from "@/actions/routine";
import { Button } from "@/components/ui/button";
import { runAction } from "@/hooks/use-action-form";

export function StarterButton() {
  const [pending, start] = useTransition();
  return (
    <Button
      variant="secondary"
      loading={pending}
      onClick={() => start(async () => void (await runAction(addStarterRoutine, "Starter routine added")))}
    >
      <Compass className="size-4" /> Use starter routine
    </Button>
  );
}
