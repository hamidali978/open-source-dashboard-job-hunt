"use client";

import { Pause, Pencil, Play } from "lucide-react";
import { useTransition } from "react";
import { deleteTask, setTaskActive } from "@/actions/routine";
import { Button } from "@/components/ui/button";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { runAction } from "@/hooks/use-action-form";
import type { RoutineTaskRow } from "@/lib/data/routine";
import { TaskDialog } from "./task-dialog";

export function TaskRowActions({ task }: { task: RoutineTaskRow }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex items-center">
      <Button
        variant="ghost"
        size="icon"
        disabled={pending}
        aria-label={task.active ? "Pause task" : "Resume task"}
        title={task.active ? "Pause" : "Resume"}
        onClick={() =>
          start(async () => void (await runAction(() => setTaskActive(task.id, !task.active), task.active ? "Task paused" : "Task resumed")))
        }
      >
        {task.active ? <Pause className="size-4" /> : <Play className="size-4" />}
      </Button>
      <TaskDialog task={task}>
        <Button variant="ghost" size="icon" aria-label={`Edit ${task.title}`}>
          <Pencil className="size-4" />
        </Button>
      </TaskDialog>
      <ConfirmDelete
        name={task.title}
        description="Its completion history is deleted too."
        onConfirm={deleteTask.bind(null, task.id)}
        success="Task deleted"
      />
    </div>
  );
}
