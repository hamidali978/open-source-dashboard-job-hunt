import "server-only";
import type { ApplicationStatus, Prisma } from "@prisma/client";
import { prisma } from "../db";
import { ACTIVE_STATUSES, PAGE_SIZE } from "../constants";
import { dateFromYmd, ymd } from "../time";
import { pageNullsLast } from "./paginate";

export type ApplicationSort = "recent" | "applied" | "followup" | "company";

export type ApplicationFilters = {
  q?: string;
  status?: ApplicationStatus;
  due?: boolean;
  sort: ApplicationSort;
  page: number;
};

// MongoDB sorts null/missing lowest, so "desc" already puts empty dates last; "followup" uses pageNullsLast.
const ORDER: Record<ApplicationSort, Prisma.ApplicationOrderByWithRelationInput[]> = {
  recent: [{ updatedAt: "desc" }],
  applied: [{ appliedDate: "desc" }, { createdAt: "desc" }],
  followup: [{ followUpDate: "asc" }, { updatedAt: "desc" }],
  company: [{ company: "asc" }, { title: "asc" }],
};

export async function listApplications(f: ApplicationFilters) {
  const and: Prisma.ApplicationWhereInput[] = [];
  if (f.status) and.push({ status: f.status });
  if (f.due) and.push({ status: { in: ACTIVE_STATUSES }, followUpDate: { lte: dateFromYmd(ymd()) } });
  if (f.q) {
    const contains = { contains: f.q, mode: "insensitive" as const };
    and.push({
      OR: [
        { company: contains },
        { title: contains },
        { location: contains },
        { recruiterName: contains },
        { notes: contains },
      ],
    });
  }
  const where: Prisma.ApplicationWhereInput = and.length ? { AND: and } : {};

  const skip = (f.page - 1) * PAGE_SIZE;
  const find = (w: Prisma.ApplicationWhereInput, s: number, t: number) =>
    prisma.application.findMany({ where: w, orderBy: ORDER[f.sort], skip: s, take: t });
  const count = (w: Prisma.ApplicationWhereInput) => prisma.application.count({ where: w });

  const { rows, total } =
    f.sort === "followup"
      ? await pageNullsLast({ where, field: "followUpDate", skip, take: PAGE_SIZE, find, count })
      : { rows: await find(where, skip, PAGE_SIZE), total: await count(where) };
  return { rows, total, pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export type ApplicationRow = Awaited<ReturnType<typeof listApplications>>["rows"][number];

/** Names for the company datalist in forms. */
export async function getCompanyNames(): Promise<string[]> {
  const rows = await prisma.company.findMany({ select: { name: true }, orderBy: { name: "asc" } });
  return rows.map((r) => r.name);
}

/** Active applications to link events to. */
export async function getApplicationOptions(): Promise<{ id: string; label: string }[]> {
  const rows = await prisma.application.findMany({
    where: { status: { in: ACTIVE_STATUSES } },
    orderBy: { updatedAt: "desc" },
    take: 150,
    select: { id: true, company: true, title: true },
  });
  return rows.map((r) => ({ id: r.id, label: `${r.company} — ${r.title}` }));
}
