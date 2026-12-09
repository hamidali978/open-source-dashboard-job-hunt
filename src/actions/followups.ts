"use server";

import { z } from "zod";
import { prisma } from "@/lib/db";
import { safeAction, fail, refresh, type ActionResult } from "@/lib/action";
import { addDays, dateFromYmd, ymd } from "@/lib/time";
import { idSchema } from "@/lib/validation";

const schema = z.object({
  kind: z.enum(["application", "contact"]),
  id: idSchema,
  snoozeDays: z.number().int().min(1).max(90).nullable(),
});

/** Mark a follow-up done (snoozeDays = null) or push it out by N days. */
export async function resolveFollowUp(
  kind: "application" | "contact",
  id: string,
  snoozeDays: number | null,
): Promise<ActionResult> {
  return safeAction(async () => {
    const parsed = schema.safeParse({ kind, id, snoozeDays });
    if (!parsed.success) return fail("Invalid request.");
    const next = snoozeDays ? dateFromYmd(addDays(ymd(), snoozeDays)) : null;

    if (kind === "application") {
      await prisma.application.update({ where: { id }, data: { followUpDate: next } });
    } else {
      await prisma.contact.update({
        where: { id },
        data: { nextFollowUp: next, ...(snoozeDays ? {} : { lastContactedAt: new Date() }) },
      });
    }
    refresh();
    return { ok: true };
  });
}
