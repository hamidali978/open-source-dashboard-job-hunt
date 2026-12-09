"use server";

import { prisma } from "@/lib/db";
import { safeAction, fail, failFromZod, refresh, type ActionResult } from "@/lib/action";
import { dateFromYmd, fromLocalInput } from "@/lib/time";
import { contactSchema, formToObject, idSchema, interactionSchema } from "@/lib/validation";

export async function saveContact(id: string | null, fd: FormData): Promise<ActionResult> {
  return safeAction(async () => {
    const parsed = contactSchema.safeParse(formToObject(fd));
    if (!parsed.success) return failFromZod(parsed.error);
    const v = parsed.data;
    const data = {
      name: v.name,
      role: v.role ?? null,
      company: v.company ?? null,
      type: v.type,
      email: v.email ?? null,
      phone: v.phone ?? null,
      linkedin: v.linkedin ?? null,
      connectionStatus: v.connectionStatus,
      nextFollowUp: v.nextFollowUp ? dateFromYmd(v.nextFollowUp) : null,
      notes: v.notes ?? null,
    };
    if (id) {
      if (!idSchema.safeParse(id).success) return fail("Invalid contact.");
      await prisma.contact.update({ where: { id }, data });
    } else {
      await prisma.contact.create({ data });
    }
    refresh();
    return { ok: true };
  });
}

export async function deleteContact(id: string): Promise<ActionResult> {
  return safeAction(async () => {
    if (!idSchema.safeParse(id).success) return fail("Invalid contact.");
    await prisma.contact.delete({ where: { id } });
    refresh();
    return { ok: true };
  });
}

export async function addInteraction(contactId: string, fd: FormData): Promise<ActionResult> {
  return safeAction(async () => {
    if (!idSchema.safeParse(contactId).success) return fail("Invalid contact.");
    const parsed = interactionSchema.safeParse(formToObject(fd));
    if (!parsed.success) return failFromZod(parsed.error);
    const v = parsed.data;

    const contact = await prisma.contact.findUnique({ where: { id: contactId }, select: { lastContactedAt: true } });
    if (!contact) return fail("That contact no longer exists.");

    const occurredAt = v.occurredAt ? fromLocalInput(v.occurredAt) : new Date();
    // No multi-document transaction: keeps this working on standalone MongoDB too. The interaction is
    // written first, so a failure in the second write can only leave a stale "last contacted" date.
    await prisma.interaction.create({ data: { contactId, channel: v.channel, summary: v.summary, occurredAt } });
    await prisma.contact.update({
      where: { id: contactId },
      data: {
        lastContactedAt:
          contact.lastContactedAt && contact.lastContactedAt > occurredAt ? contact.lastContactedAt : occurredAt,
        ...(v.nextFollowUp ? { nextFollowUp: dateFromYmd(v.nextFollowUp) } : {}),
      },
    });
    refresh();
    return { ok: true };
  });
}

export async function deleteInteraction(id: string): Promise<ActionResult> {
  return safeAction(async () => {
    if (!idSchema.safeParse(id).success) return fail("Invalid interaction.");
    await prisma.interaction.delete({ where: { id } });
    refresh();
    return { ok: true };
  });
}
