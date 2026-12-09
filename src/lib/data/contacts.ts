import "server-only";
import type { ConnectionStatus, ContactType, Prisma } from "@prisma/client";
import { prisma } from "../db";
import { PAGE_SIZE } from "../constants";
import { dateFromYmd, ymd } from "../time";
import { pageNullsLast } from "./paginate";

export type ContactFilters = {
  q?: string;
  type?: ContactType;
  status?: ConnectionStatus;
  due?: boolean;
  page: number;
};

export async function listContacts(f: ContactFilters) {
  const where: Prisma.ContactWhereInput = {
    ...(f.type ? { type: f.type } : {}),
    ...(f.status ? { connectionStatus: f.status } : {}),
    ...(f.due ? { nextFollowUp: { lte: dateFromYmd(ymd()) } } : {}),
    ...(f.q
      ? {
          OR: [
            { name: { contains: f.q, mode: "insensitive" } },
            { company: { contains: f.q, mode: "insensitive" } },
            { role: { contains: f.q, mode: "insensitive" } },
            { email: { contains: f.q, mode: "insensitive" } },
            { notes: { contains: f.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const { rows, total } = await pageNullsLast({
    where,
    field: "nextFollowUp",
    skip: (f.page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    find: (w, skip, take) =>
      prisma.contact.findMany({
        where: w,
        orderBy: [{ nextFollowUp: "asc" }, { name: "asc" }],
        skip,
        take,
        include: {
          _count: { select: { interactions: true } },
          interactions: { orderBy: { occurredAt: "desc" }, take: 30 },
        },
      }),
    count: (w) => prisma.contact.count({ where: w }),
  });
  return { rows, total, pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export type ContactRow = Awaited<ReturnType<typeof listContacts>>["rows"][number];

export async function getContact(id: string) {
  return prisma.contact.findUnique({
    where: { id },
    include: { interactions: { orderBy: { occurredAt: "desc" }, take: 200 } },
  });
}
