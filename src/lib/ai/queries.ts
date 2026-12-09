import "server-only";
import { prisma } from "../db";
import { SINGLETON_ID } from "../constants";
import type { AssistantMsg } from "./types";

export const HISTORY_LIMIT = 200;

export async function getChatHistory(limit = 60): Promise<AssistantMsg[]> {
  const rows = await prisma.assistantMessage.findMany({
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit,
  });
  return rows.reverse().map(toMsg);
}

export function toMsg(r: {
  id: string;
  role: "USER" | "ASSISTANT";
  task: string | null;
  content: string;
  provider: string | null;
  createdAt: Date;
}): AssistantMsg {
  return { id: r.id, role: r.role, task: r.task, content: r.content, provider: r.provider, createdAt: r.createdAt.toISOString() };
}

export async function getProfile() {
  return prisma.profile.findUnique({ where: { id: SINGLETON_ID } });
}

export type ProfileRow = NonNullable<Awaited<ReturnType<typeof getProfile>>>;

export async function getContactOptions(): Promise<{ id: string; label: string }[]> {
  const rows = await prisma.contact.findMany({ orderBy: { name: "asc" }, take: 300, select: { id: true, name: true, company: true } });
  return rows.map((c) => ({ id: c.id, label: c.company ? `${c.name} · ${c.company}` : c.name }));
}
