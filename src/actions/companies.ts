"use server";

import { prisma } from "@/lib/db";
import { safeAction, fail, failFromZod, refresh, type ActionResult } from "@/lib/action";
import { PRIORITY_RANK } from "@/lib/constants";
import { companySchema, formToObject, idSchema } from "@/lib/validation";

export async function saveCompany(id: string | null, fd: FormData): Promise<ActionResult> {
  return safeAction(async () => {
    const parsed = companySchema.safeParse(formToObject(fd));
    if (!parsed.success) return failFromZod(parsed.error);
    const v = parsed.data;

    const duplicate = await prisma.company.findFirst({
      where: { name: { equals: v.name, mode: "insensitive" }, ...(id ? { NOT: { id } } : {}) },
      select: { id: true },
    });
    if (duplicate) return fail("That company is already tracked.", { name: ["Already exists"] });

    const data = {
      name: v.name,
      website: v.website ?? null,
      linkedin: v.linkedin ?? null,
      careersUrl: v.careersUrl ?? null,
      location: v.location ?? null,
      industry: v.industry ?? null,
      priority: v.priority,
      priorityRank: PRIORITY_RANK[v.priority],
      notes: v.notes ?? null,
    };

    if (id) {
      if (!idSchema.safeParse(id).success) return fail("Invalid company.");
      const company = await prisma.company.update({ where: { id }, data });
      await prisma.application.updateMany({
        where: { company: { equals: company.name, mode: "insensitive" }, companyId: null },
        data: { companyId: company.id },
      });
    } else {
      const company = await prisma.company.create({ data });
      // Link applications that were logged before this company was tracked.
      await prisma.application.updateMany({
        where: { company: { equals: company.name, mode: "insensitive" }, companyId: null },
        data: { companyId: company.id },
      });
    }
    refresh();
    return { ok: true };
  });
}

export async function deleteCompany(id: string): Promise<ActionResult> {
  return safeAction(async () => {
    if (!idSchema.safeParse(id).success) return fail("Invalid company.");
    await prisma.company.delete({ where: { id } });
    refresh();
    return { ok: true };
  });
}
