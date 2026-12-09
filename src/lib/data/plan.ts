import "server-only";
import { prisma } from "../db";

export const PLAN_TEXT_LIMIT = 40_000;

/** The most recently imported plan, with how many routine tasks came from it. */
export async function getLatestPlan() {
  const plan = await prisma.routinePlan.findFirst({ orderBy: { createdAt: "desc" } });
  if (!plan) return null;
  const taskCount = await prisma.routineTask.count({ where: { planId: plan.id } });
  return { ...plan, taskCount };
}

export type LatestPlan = NonNullable<Awaited<ReturnType<typeof getLatestPlan>>>;
