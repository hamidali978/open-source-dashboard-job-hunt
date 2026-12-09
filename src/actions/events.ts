"use server";

import { prisma } from "@/lib/db";
import { safeAction, fail, failFromZod, refresh, type ActionResult } from "@/lib/action";
import { fromLocalInput } from "@/lib/time";
import { eventSchema, formToObject, idSchema } from "@/lib/validation";

export async function saveEvent(id: string | null, fd: FormData): Promise<ActionResult> {
  return safeAction(async () => {
    const parsed = eventSchema.safeParse(formToObject(fd));
    if (!parsed.success) return failFromZod(parsed.error);
    const v = parsed.data;

    if (v.applicationId) {
      const exists = await prisma.application.count({ where: { id: v.applicationId } });
      if (!exists) return fail("Linked application not found.", { applicationId: ["Not found"] });
    }

    const data = {
      title: v.title,
      type: v.type,
      startsAt: fromLocalInput(v.startsAt),
      endsAt: v.endsAt ? fromLocalInput(v.endsAt) : null,
      location: v.location ?? null,
      notes: v.notes ?? null,
      applicationId: v.applicationId ?? null,
    };
    if (id) {
      if (!idSchema.safeParse(id).success) return fail("Invalid event.");
      await prisma.event.update({ where: { id }, data });
    } else {
      await prisma.event.create({ data });
    }
    refresh();
    return { ok: true };
  });
}

export async function deleteEvent(id: string): Promise<ActionResult> {
  return safeAction(async () => {
    if (!idSchema.safeParse(id).success) return fail("Invalid event.");
    await prisma.event.delete({ where: { id } });
    refresh();
    return { ok: true };
  });
}
