"use server";

import { ConnectionStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { safeAction, fail, failFromZod, refresh, type ActionResult } from "@/lib/action";
import { parsePersonInput } from "@/lib/quick-parse";
import { addDays, dateFromYmd, ymd } from "@/lib/time";
import { applicationSchema, contactSchema, formToObject } from "@/lib/validation";

/** One-step job log. Only company + title are needed; the rest gets sensible defaults. */
export async function quickAddJob(fd: FormData): Promise<ActionResult> {
  return safeAction(async () => {
    const o = formToObject(fd);
    const parsed = applicationSchema.safeParse({
      company: o.company,
      title: o.title,
      jobUrl: o.jobUrl,
      source: o.source,
      location: o.location,
      status: o.status === "WISHLIST" ? "WISHLIST" : "APPLIED",
    });
    if (!parsed.success) return failFromZod(parsed.error);
    const v = parsed.data;

    const linked = await prisma.company.findFirst({
      where: { name: { equals: v.company, mode: "insensitive" } },
      select: { id: true },
    });
    const today = ymd();
    await prisma.application.create({
      data: {
        company: v.company,
        companyId: linked?.id ?? null,
        title: v.title,
        location: v.location ?? null,
        jobUrl: v.jobUrl ?? null,
        source: v.source ?? null,
        status: v.status,
        appliedDate: v.status === "WISHLIST" ? null : dateFromYmd(today),
        followUpDate: v.status === "WISHLIST" ? null : dateFromYmd(addDays(today, 7)),
        statusEvents: { create: { status: v.status } },
      },
    });
    refresh();
    return { ok: true };
  });
}

const STAGES = {
  request: { status: "REQUEST_SENT", rank: 1, label: "Sent a connection request", followUpDays: 7 },
  message: { status: "CONNECTED", rank: 2, label: "Sent a message", followUpDays: 5 },
  reply: { status: "IN_CONVERSATION", rank: 3, label: "They replied", followUpDays: 3 },
} as const satisfies Record<string, { status: ConnectionStatus; rank: number; label: string; followUpDays: number }>;

const RANK: Record<ConnectionStatus, number> = { NOT_CONNECTED: 0, REQUEST_SENT: 1, CONNECTED: 2, IN_CONVERSATION: 3 };

type OutreachResult = { name: string; created: boolean };

/**
 * One-step LinkedIn outreach log: finds the person (by profile link or name) or creates them,
 * records the touchpoint, moves the connection status forward (never back) and sets the next follow-up.
 */
export async function quickLogOutreach(fd: FormData): Promise<ActionResult<OutreachResult>> {
  return safeAction<OutreachResult>(async () => {
    const o = formToObject(fd);
    const stage = STAGES[(o.stage as keyof typeof STAGES) in STAGES ? (o.stage as keyof typeof STAGES) : "request"];
    const person = parsePersonInput(String(o.person ?? ""));
    if (!person.name) return fail("Enter a name or paste a LinkedIn profile link.", { person: ["Enter a name or a LinkedIn link"] });

    const extra = contactSchema.safeParse({
      name: person.name,
      company: o.company,
      type: o.type,
      linkedin: person.linkedin,
      connectionStatus: stage.status,
    });
    if (!extra.success) return failFromZod(extra.error);
    const v = extra.data;

    const existing = await prisma.contact.findFirst({
      where: person.slug
        ? { linkedin: { contains: person.slug, mode: "insensitive" } }
        : { name: { equals: person.name, mode: "insensitive" } },
      select: { id: true, name: true, connectionStatus: true, company: true, linkedin: true },
    });

    const now = new Date();
    const note = String(o.note ?? "").trim().slice(0, 2000);
    const summary = note || stage.label;
    const followUp = dateFromYmd(addDays(ymd(), stage.followUpDays));

    let contactId: string;
    let name: string;
    if (existing) {
      contactId = existing.id;
      name = existing.name;
      await prisma.contact.update({
        where: { id: existing.id },
        data: {
          connectionStatus: RANK[existing.connectionStatus] >= stage.rank ? existing.connectionStatus : stage.status,
          lastContactedAt: now,
          nextFollowUp: followUp,
          ...(!existing.company && v.company ? { company: v.company } : {}),
          ...(!existing.linkedin && v.linkedin ? { linkedin: v.linkedin } : {}),
        },
      });
    } else {
      const c = await prisma.contact.create({
        data: {
          name: v.name,
          company: v.company ?? null,
          type: v.type,
          linkedin: v.linkedin ?? null,
          connectionStatus: stage.status,
          lastContactedAt: now,
          nextFollowUp: followUp,
        },
      });
      contactId = c.id;
      name = c.name;
    }
    await prisma.interaction.create({ data: { contactId, channel: "LINKEDIN", summary, occurredAt: now } });
    refresh();
    return { ok: true, data: { name, created: !existing } };
  });
}
