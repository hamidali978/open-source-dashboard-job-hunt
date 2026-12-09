"use server";

import { prisma } from "@/lib/db";
import { safeAction, fail, failFromZod, refresh, type ActionResult } from "@/lib/action";
import { STARTER_ROUTINE } from "@/lib/constants";
import { dateFromYmd, isYmd, ymd } from "@/lib/time";
import { formToObject, idSchema, routineSchema } from "@/lib/validation";

export async function saveTask(id: string | null, fd: FormData): Promise<ActionResult> {
  return safeAction(async () => {
    const parsed = routineSchema.safeParse(formToObject(fd, ["daysOfWeek"]));
    if (!parsed.success) return failFromZod(parsed.error);
    const v = parsed.data;
    const data = {
      title: v.title,
      notes: v.notes ?? null,
      recurrence: v.recurrence,
      daysOfWeek: v.recurrence === "CUSTOM" ? [...new Set(v.daysOfWeek)].sort() : [],
      onceDate: v.recurrence === "ONCE" && v.onceDate ? dateFromYmd(v.onceDate) : null,
      remindAt: v.remindAt ?? null,
      active: v.active,
    };
    if (id) {
      if (!idSchema.safeParse(id).success) return fail("Invalid task.");
      await prisma.routineTask.update({ where: { id }, data });
    } else {
      const last = await prisma.routineTask.aggregate({ _max: { sortOrder: true } });
      await prisma.routineTask.create({ data: { ...data, sortOrder: (last._max.sortOrder ?? -1) + 1 } });
    }
    refresh();
    return { ok: true };
  });
}

export async function deleteTask(id: string): Promise<ActionResult> {
  return safeAction(async () => {
    if (!idSchema.safeParse(id).success) return fail("Invalid task.");
    await prisma.routineTask.delete({ where: { id } });
    refresh();
    return { ok: true };
  });
}

export async function setTaskActive(id: string, active: boolean): Promise<ActionResult> {
  return safeAction(async () => {
    if (!idSchema.safeParse(id).success) return fail("Invalid task.");
    await prisma.routineTask.update({ where: { id }, data: { active } });
    refresh();
    return { ok: true };
  });
}

/** Mark a task done / not done on a given Dubai date (today or earlier). */
export async function toggleTask(taskId: string, date: string, done: boolean): Promise<ActionResult> {
  return safeAction(async () => {
    if (!idSchema.safeParse(taskId).success || !isYmd(date)) return fail("Invalid request.");
    if (date > ymd()) return fail("You can't complete a task in the future.");
    const day = dateFromYmd(date);
    if (done) {
      await prisma.routineCompletion.upsert({
        where: { taskId_date: { taskId, date: day } },
        update: {},
        create: { taskId, date: day },
      });
    } else {
      await prisma.routineCompletion.deleteMany({ where: { taskId, date: day } });
    }
    refresh();
    return { ok: true };
  });
}

/** One-click onboarding: only works while the routine list is empty. */
export async function addStarterRoutine(): Promise<ActionResult> {
  return safeAction(async () => {
    if ((await prisma.routineTask.count()) > 0) return fail("You already have routine tasks.");
    await prisma.routineTask.createMany({
      data: STARTER_ROUTINE.map((t, i) => ({
        title: t.title,
        recurrence: t.recurrence,
        remindAt: t.remindAt ?? null,
        sortOrder: i,
      })),
    });
    refresh();
    return { ok: true };
  });
}
