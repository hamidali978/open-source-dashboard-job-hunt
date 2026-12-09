import "server-only";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import type { ZodError } from "zod";

export type ActionResult<T = void> =
  | { ok: true; data?: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

export function fail(error: string, fieldErrors?: Record<string, string[]>): ActionResult<never> {
  return { ok: false, error, fieldErrors };
}

export function failFromZod(err: ZodError): ActionResult<never> {
  return fail("Please fix the highlighted fields.", err.flatten().fieldErrors as Record<string, string[]>);
}

/** Uniform error mapping for every mutation (no auth: single-user, local app). */
export async function safeAction<T>(fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      if (e.code === "P2002") return fail("That already exists.");
      if (e.code === "P2025") return fail("That record no longer exists.");
      if (e.code === "P2023") return fail("That record id is not valid.");
    }
    console.error("[action]", e);
    return fail("Something went wrong. Please try again.");
  }
}

export function refresh(): void {
  revalidatePath("/", "layout");
}
