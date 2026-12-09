"use server";

import { ApplicationStatus } from "@prisma/client";
import type { z } from "zod";
import { prisma } from "@/lib/db";
import { safeAction, fail, failFromZod, refresh, type ActionResult } from "@/lib/action";
import { dateFromYmd, ymd } from "@/lib/time";
import { applicationSchema, formToObject, idSchema } from "@/lib/validation";

type ApplicationInput = z.infer<typeof applicationSchema>;

function toData(v: ApplicationInput, companyId: string | null) {
  return {
    company: v.company,
    companyId,
    title: v.title,
    location: v.location ?? null,
    salary: v.salary ?? null,
    jobUrl: v.jobUrl ?? null,
    source: v.source ?? null,
    // Wishlist items have no application date; everything else defaults to today (Dubai).
    appliedDate: v.appliedDate ? dateFromYmd(v.appliedDate) : v.status === "WISHLIST" ? null : dateFromYmd(ymd()),
    status: v.status,
    followUpDate: v.followUpDate ? dateFromYmd(v.followUpDate) : null,
    recruiterName: v.recruiterName ?? null,
    recruiterEmail: v.recruiterEmail ?? null,
    recruiterPhone: v.recruiterPhone ?? null,
    recruiterLinkedin: v.recruiterLinkedin ?? null,
    notes: v.notes ?? null,
  };
}

export async function saveApplication(id: string | null, fd: FormData): Promise<ActionResult> {
  return safeAction(async () => {
    const parsed = applicationSchema.safeParse(formToObject(fd));
    if (!parsed.success) return failFromZod(parsed.error);
    const v = parsed.data;

    const linked = await prisma.company.findFirst({
      where: { name: { equals: v.company, mode: "insensitive" } },
      select: { id: true },
    });
    const data = toData(v, linked?.id ?? null);

    if (id) {
      if (!idSchema.safeParse(id).success) return fail("Invalid application.");
      const prev = await prisma.application.findUnique({ where: { id }, select: { status: true } });
      if (!prev) return fail("That application no longer exists.");
      await prisma.application.update({
        where: { id },
        data: {
          ...data,
          ...(prev.status !== v.status ? { statusEvents: { create: { status: v.status } } } : {}),
        },
      });
    } else {
      await prisma.application.create({ data: { ...data, statusEvents: { create: { status: v.status } } } });
    }
    refresh();
    return { ok: true };
  });
}

export async function setApplicationStatus(id: string, status: ApplicationStatus): Promise<ActionResult> {
  return safeAction(async () => {
    if (!idSchema.safeParse(id).success || !(status in ApplicationStatus)) return fail("Invalid request.");
    const prev = await prisma.application.findUnique({ where: { id }, select: { status: true, appliedDate: true } });
    if (!prev) return fail("That application no longer exists.");
    if (prev.status === status) return { ok: true };
    await prisma.application.update({
      where: { id },
      data: {
        status,
        ...(status !== "WISHLIST" && !prev.appliedDate ? { appliedDate: dateFromYmd(ymd()) } : {}),
        statusEvents: { create: { status } },
      },
    });
    refresh();
    return { ok: true };
  });
}

export async function deleteApplication(id: string): Promise<ActionResult> {
  return safeAction(async () => {
    if (!idSchema.safeParse(id).success) return fail("Invalid application.");
    await prisma.application.delete({ where: { id } });
    refresh();
    return { ok: true };
  });
}
