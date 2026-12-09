import "server-only";
import { prisma } from "../db";
import { ymd, ymdFromDate } from "../time";
import { humanize } from "../utils";
import { buildCareerContext } from "./context";
import { localProvider, resolveProvider } from "./providers";
import { ProviderError } from "./providers/groq";
import type { AssistantInput } from "./schemas";
import { RECRUITER_KIND_LABEL, type AssistantRequest, type ChatTurn, type RecruiterParams } from "./types";

const TIMEOUT_MS = 45_000;
const MAX_REPLY = 20_000;

export type AssistantResult = {
  text: string;
  provider: string;
  /** Short label for the stored "user" message. */
  label: string;
};

/** Turns the validated form input into a provider request, resolving linked contact/application details. */
async function toRequest(input: AssistantInput, history: ChatTurn[]): Promise<{ req: AssistantRequest; label: string }> {
  switch (input.task) {
    case "chat":
      return { req: { task: "chat", message: input.message, history }, label: input.message };

    case "priorities":
      return { req: { task: "priorities" }, label: "What should I focus on today?" };

    case "analyze_job": {
      const { jobText, title, company } = input;
      const label = `Analyze job description${title ? `: ${title}` : ""}${company ? ` @ ${company}` : ""} (${jobText.length.toLocaleString("en-US")} characters)`;
      return { req: { task: "analyze_job", params: { jobText, title, company } }, label };
    }

    case "recruiter_message": {
      const params: RecruiterParams = { kind: input.kind, tone: input.tone, notes: input.notes, recipientName: input.recipientName };

      if (input.applicationId) {
        const a = await prisma.application.findUnique({
          where: { id: input.applicationId },
          select: { company: true, title: true, appliedDate: true, status: true, recruiterName: true },
        });
        if (a) {
          params.company = a.company;
          params.role = a.title;
          params.status = humanize(a.status);
          if (a.appliedDate) params.appliedDate = ymdFromDate(a.appliedDate);
          params.recipientName ??= a.recruiterName ?? undefined;
        }
      }
      if (input.contactId) {
        const c = await prisma.contact.findUnique({
          where: { id: input.contactId },
          select: {
            name: true,
            company: true,
            interactions: { orderBy: { occurredAt: "desc" }, take: 1, select: { summary: true, occurredAt: true } },
          },
        });
        if (c) {
          // An explicitly typed name wins; otherwise use the contact.
          params.recipientName ||= c.name;
          params.company ??= c.company ?? undefined;
          const last = c.interactions[0];
          if (last) params.lastInteraction = `${ymd(last.occurredAt)}: ${last.summary}`;
        }
      }
      const to = params.recipientName ? ` to ${params.recipientName}` : "";
      const at = params.company ? ` (${params.company}${params.role ? `, ${params.role}` : ""})` : "";
      return { req: { task: "recruiter_message", params }, label: `Draft: ${RECRUITER_KIND_LABEL[input.kind].toLowerCase()}${to}${at}` };
    }
  }
}

/**
 * Runs one assistant request. Never throws for provider problems: if an external LLM errors, times out,
 * or returns nothing, the built-in assistant answers instead and a note says so.
 */
export async function runAssistant(input: AssistantInput, history: ChatTurn[] = []): Promise<AssistantResult> {
  const [{ req, label }, ctx] = await Promise.all([toRequest(input, history), buildCareerContext()]);
  const { provider } = resolveProvider();

  if (provider.id !== "local") {
    let reason: string | undefined;
    try {
      const text = (await provider.generate(req, ctx, AbortSignal.timeout(TIMEOUT_MS))).trim();
      if (text) return { text: text.slice(0, MAX_REPLY), provider: provider.id, label };
    } catch (e) {
      console.error("[assistant] provider failed, falling back:", e instanceof Error ? e.message : e);
      reason = e instanceof ProviderError ? e.userMessage : "The AI provider didn't respond.";
    }
    const text = await localProvider.generate(req, ctx);
    return {
      text: `_${reason ?? "The AI provider returned nothing."} This answer comes from the built-in assistant._\n\n${text}`,
      provider: "local",
      label,
    };
  }

  return { text: await localProvider.generate(req, ctx), provider: "local", label };
}
