import "server-only";
import type { Prisma, Priority } from "@prisma/client";
import { prisma } from "../db";
import { PAGE_SIZE } from "../constants";

export async function listCompanies(f: { q?: string; priority?: Priority; page: number }) {
  const where: Prisma.CompanyWhereInput = {
    ...(f.priority ? { priority: f.priority } : {}),
    ...(f.q
      ? {
          OR: [
            { name: { contains: f.q, mode: "insensitive" } },
            { industry: { contains: f.q, mode: "insensitive" } },
            { location: { contains: f.q, mode: "insensitive" } },
            { notes: { contains: f.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.company.findMany({
      where,
      orderBy: [{ priorityRank: "desc" }, { name: "asc" }],
      skip: (f.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { _count: { select: { applications: true } } },
    }),
    prisma.company.count({ where }),
  ]);
  return { rows, total, pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export type CompanyRow = Awaited<ReturnType<typeof listCompanies>>["rows"][number];
