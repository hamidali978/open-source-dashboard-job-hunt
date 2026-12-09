"use server";

import { prisma } from "@/lib/db";
import { SINGLETON_ID } from "@/lib/constants";
import { safeAction, fail, failFromZod, refresh, type ActionResult } from "@/lib/action";
import { assistantRequestSchema, profileSchema } from "@/lib/ai/schemas";
import { HISTORY_LIMIT, getChatHistory, toMsg } from "@/lib/ai/queries";
import { runAssistant } from "@/lib/ai/service";
import type { AssistantMsg, ChatTurn } from "@/lib/ai/types";
import { formToObject } from "@/lib/validation";

const MAX_PER_MINUTE = 8;

/** Ask the assistant something (chat, priorities, recruiter message or job analysis). */
type SendData = { messages: AssistantMsg[] };

export async function sendAssistantMessage(fd: FormData): Promise<ActionResult<SendData>> {
  return safeAction<SendData>(async () => {
    const settings = await prisma.settings.findUnique({ where: { id: SINGLETON_ID }, select: { aiEnabled: true } });
    if (settings && !settings.aiEnabled) return fail("The AI assistant is turned off in Settings.");

    const parsed = assistantRequestSchema.safeParse(formToObject(fd));
    if (!parsed.success) return failFromZod(parsed.error);

    // Cheap guard against runaway loops / accidental double-submits (also caps LLM spend).
    const recent = await prisma.assistantMessage.count({
      where: { role: "USER", createdAt: { gt: new Date(Date.now() - 60_000) } },
    });
    if (recent >= MAX_PER_MINUTE) return fail("You're sending requests very quickly. Wait a few seconds and try again.");

    const history: ChatTurn[] =
      parsed.data.task === "chat"
        ? (await getChatHistory(10)).map((m) => ({ role: m.role === "USER" ? "user" : "assistant", content: m.content }))
        : [];

    const result = await runAssistant(parsed.data, history);

    const user = await prisma.assistantMessage.create({
      data: { role: "USER", task: parsed.data.task, content: result.label },
    });
    const assistant = await prisma.assistantMessage.create({
      data: { role: "ASSISTANT", task: parsed.data.task, content: result.text, provider: result.provider },
    });

    // Keep the table small: drop everything older than the newest HISTORY_LIMIT messages.
    const cutoff = await prisma.assistantMessage.findMany({
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: HISTORY_LIMIT,
      take: 1,
      select: { createdAt: true },
    });
    if (cutoff[0]) await prisma.assistantMessage.deleteMany({ where: { createdAt: { lte: cutoff[0].createdAt } } });

    return { ok: true, data: { messages: [toMsg(user), toMsg(assistant)] } };
  });
}

export async function clearAssistantChat(): Promise<ActionResult> {
  return safeAction(async () => {
    await prisma.assistantMessage.deleteMany();
    refresh();
    return { ok: true };
  });
}

export async function saveProfile(fd: FormData): Promise<ActionResult> {
  return safeAction(async () => {
    const parsed = profileSchema.safeParse(formToObject(fd));
    if (!parsed.success) return failFromZod(parsed.error);
    const v = parsed.data;
    const data = {
      fullName: v.fullName ?? null,
      headline: v.headline ?? null,
      summary: v.summary ?? null,
      skills: v.skills,
      yearsExperience: v.yearsExperience ?? null,
      targetRoles: v.targetRoles ?? null,
      currentLocation: v.currentLocation ?? null,
      visaStatus: v.visaStatus ?? null,
      expectedSalary: v.expectedSalary ?? null,
      resumeText: v.resumeText ?? null,
    };
    await prisma.profile.upsert({ where: { id: SINGLETON_ID }, update: data, create: { id: SINGLETON_ID, ...data } });
    refresh();
    return { ok: true };
  });
}
