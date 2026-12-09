"use server";

import { z } from "zod";
import { prisma } from "@/lib/db";
import { safeAction, fail, refresh, type ActionResult } from "@/lib/action";
import { PLAN_TEXT_LIMIT } from "@/lib/data/plan";
import { getSettings } from "@/lib/data/settings";
import { extractPlanWithAI } from "@/lib/plan-ai";
import { daysToRecurrence, type PlanItem } from "@/lib/plan-parse";
import { ProviderError } from "@/lib/ai/providers/groq";
import { resolveGroqConfig } from "@/lib/ai/providers";
import { idSchema } from "@/lib/validation";
import { dateFromYmd, isHm, isYmd } from "@/lib/time";

/** Whether the optional "read with AI" button should be offered. */
export async function aiPlanAvailable(): Promise<boolean> {
  try {
    return !!resolveGroqConfig() && (await getSettings()).aiEnabled;
  } catch {
    return false;
  }
}

/** Optional: let Groq read the plan. The local parser is always available as the default. */
export async function readPlanWithAI(text: string): Promise<ActionResult<{ items: PlanItem[] }>> {
  return safeAction<{ items: PlanItem[] }>(async () => {
    const cfg = resolveGroqConfig();
    if (!cfg || !(await getSettings()).aiEnabled) return fail("AI reading isn't set up. Add a free Groq key (see README) or use the built-in reader.");
    if (typeof text !== "string" || text.trim().length < 10) return fail("Paste your plan first.");
    try {
      const items = await extractPlanWithAI(cfg, text, AbortSignal.timeout(45_000));
      if (!items.length) return fail("The AI didn't find any tasks in that text. Try the built-in reader.");
      return { ok: true, data: { items } };
    } catch (e) {
      console.error("[plan] AI extraction failed:", e instanceof Error ? e.message : e);
      return fail(e instanceof ProviderError ? e.userMessage : "The AI answer couldn't be read. Try the built-in reader.");
    }
  });
}

const importSchema = z.object({
  title: z.string().trim().max(120).default(""),
  sourceText: z.string().trim().min(10, "Paste or upload your plan first").max(PLAN_TEXT_LIMIT, "That plan is too long"),
  replace: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
  /** Remove every routine task that isn't part of this import (e.g. the starter routine). */
  clearOthers: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
  /** "dates": tasks under a dated heading happen once, on that date. "weekly": they repeat on that weekday. */
  schedule: z.enum(["dates", "weekly"]).default("weekly"),
  items: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(160),
        days: z.array(z.number().int().min(0).max(6)).min(1).max(7),
        time: z.string().refine((t) => t === "" || isHm(t)),
        date: z.string().refine((d) => d === "" || isYmd(d)).default(""),
      }),
    )
    .min(1, "Select at least one task")
    .max(80),
});

/** Saves the plan text (the assistant reads it) and creates the reviewed tasks from it. */
export async function importPlan(fd: FormData): Promise<ActionResult<{ added: number }>> {
  return safeAction<{ added: number }>(async () => {
    let items: unknown;
    try {
      items = JSON.parse(String(fd.get("items") ?? "[]"));
    } catch {
      return fail("Couldn't read the task list. Preview the plan again.");
    }
    const parsed = importSchema.safeParse({
      title: fd.get("title") ?? "",
      sourceText: fd.get("sourceText") ?? "",
      replace: fd.get("replace"),
      clearOthers: fd.get("clearOthers"),
      schedule: fd.get("schedule") ?? "weekly",
      items,
    });
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      return fail(first?.message && first.message !== "Required" ? first.message : "Check the plan and tasks, then try again.");
    }
    const v = parsed.data;

    if (v.replace) {
      // Only tasks that came from an earlier import; tasks you added by hand are never touched.
      const old = await prisma.routinePlan.findMany({ select: { id: true } });
      const ids = old.map((p) => p.id);
      if (ids.length) {
        const tasks = await prisma.routineTask.findMany({ where: { planId: { in: ids } }, select: { id: true } });
        const taskIds = tasks.map((t) => t.id);
        if (taskIds.length) {
          await prisma.routineCompletion.deleteMany({ where: { taskId: { in: taskIds } } });
          await prisma.routineTask.deleteMany({ where: { id: { in: taskIds } } });
        }
        await prisma.routinePlan.deleteMany({ where: { id: { in: ids } } });
      }
    }

    if (v.clearOthers) {
      const rest = await prisma.routineTask.findMany({ select: { id: true } });
      const restIds = rest.map((t) => t.id);
      if (restIds.length) {
        await prisma.routineCompletion.deleteMany({ where: { taskId: { in: restIds } } });
        await prisma.routineTask.deleteMany({ where: { id: { in: restIds } } });
      }
    }

    const plan = await prisma.routinePlan.create({
      data: { title: v.title || "My weekly plan", sourceText: v.sourceText },
    });
    const last = await prisma.routineTask.aggregate({ _max: { sortOrder: true } });
    let order = (last._max.sortOrder ?? -1) + 1;
    // Sort by date, then time of day, so the list reads naturally; untimed tasks come after timed ones.
    const sorted = [...v.items].sort((a, b) => a.date.localeCompare(b.date) || (a.time || "99:99").localeCompare(b.time || "99:99"));
    await prisma.routineTask.createMany({
      data: sorted.map((t) => {
        const base = { title: t.title, remindAt: t.time || null, sortOrder: order++, planId: plan.id };
        if (v.schedule === "dates" && t.date) return { ...base, recurrence: "ONCE" as const, daysOfWeek: [], onceDate: dateFromYmd(t.date) };
        const { recurrence, daysOfWeek } = daysToRecurrence(t.days);
        return { ...base, recurrence, daysOfWeek };
      }),
    });
    refresh();
    return { ok: true, data: { added: v.items.length } };
  });
}

/** Removes the plan text and the routine tasks that were created from it. */
export async function deletePlan(id: string): Promise<ActionResult> {
  return safeAction(async () => {
    if (!idSchema.safeParse(id).success) return fail("Invalid plan.");
    const tasks = await prisma.routineTask.findMany({ where: { planId: id }, select: { id: true } });
    const taskIds = tasks.map((t) => t.id);
    if (taskIds.length) {
      await prisma.routineCompletion.deleteMany({ where: { taskId: { in: taskIds } } });
      await prisma.routineTask.deleteMany({ where: { id: { in: taskIds } } });
    }
    await prisma.routinePlan.deleteMany({ where: { id } });
    refresh();
    return { ok: true };
  });
}
