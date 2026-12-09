import "server-only";
import { cache } from "react";
import { prisma } from "../db";
import { SINGLETON_ID } from "../constants";

/** Settings document (created on first access). */
export const getSettings = cache(async () => {
  const existing = await prisma.settings.findUnique({ where: { id: SINGLETON_ID } });
  if (existing) return existing;
  try {
    return await prisma.settings.create({ data: { id: SINGLETON_ID } });
  } catch {
    // Created concurrently by another request.
    return prisma.settings.findUniqueOrThrow({ where: { id: SINGLETON_ID } });
  }
});

export type PublicSettings = Awaited<ReturnType<typeof getSettings>>;
