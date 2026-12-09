import type { AIProvider } from "../types";
import { buildPrompt } from "./prompts";

export const GROQ_DEFAULT_MODEL = "openai/gpt-oss-20b";
const BASE_URL = "https://api.groq.com/openai/v1";

/** Error whose `userMessage` is safe to show in the UI (never contains the key or raw API output). */
export class ProviderError extends Error {
  constructor(
    message: string,
    readonly userMessage: string,
  ) {
    super(message);
  }
}

type Config = { apiKey: string; model: string };
type Msg = { role: "system" | "user" | "assistant"; content: string };

function describe(status: number): string {
  if (status === 429) return "Groq's free-tier limit was reached (requests or tokens per minute/day). Try again in a minute.";
  if (status === 401 || status === 403) return "Groq rejected the API key. Check AI_API_KEY.";
  if (status === 404 || status === 400) return "Groq didn't accept the request. Check that AI_MODEL is a model available to your account.";
  if (status >= 500) return "Groq is having problems right now.";
  return `Groq returned HTTP ${status}.`;
}

/** One chat completion. Throws `ProviderError` with a message that is safe to show. */
export async function groqComplete(
  { apiKey, model }: Config,
  messages: Msg[],
  opts: { maxTokens?: number; temperature?: number; signal?: AbortSignal } = {},
): Promise<string> {
  const body: Record<string, unknown> = {
    model,
    messages,
    temperature: opts.temperature ?? 0.4,
    max_completion_tokens: opts.maxTokens ?? 1800,
  };
  if (/gpt-oss/i.test(model)) body.reasoning_effort = "low";

  let res: Response;
  try {
    res = await fetch(`${BASE_URL}/chat/completions`, {
      method: "POST",
      signal: opts.signal,
      headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(body),
    });
  } catch (e) {
    if (e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError")) {
      throw new ProviderError("timeout", "Groq took too long to answer.");
    }
    throw new ProviderError("network", "Couldn't reach Groq. Check your internet connection.");
  }
  if (!res.ok) throw new ProviderError(`Groq responded ${res.status}`, describe(res.status));

  const json = (await res.json()) as { choices?: { message?: { content?: string | null } }[] };
  const text = json.choices?.[0]?.message?.content?.trim();
  if (!text) throw new ProviderError("empty", "Groq returned an empty answer.");
  return text;
}

/**
 * Groq adapter (https://console.groq.com, free tier). Groq's chat endpoint is OpenAI-compatible, so this is a
 * plain `fetch` with no SDK. The default model is a reasoning model, so reasoning effort is kept low and the
 * completion is capped to stay inside the free tier's tokens-per-minute budget.
 * Tested against stubbed responses only. Try it with your own key.
 */
export function createGroqProvider(cfg: Config): AIProvider {
  return {
    id: "groq",
    label: "Groq",
    async generate(req, ctx, signal) {
      const { system, turns } = buildPrompt(req, ctx);
      return groqComplete(cfg, [{ role: "system", content: system }, ...turns], { signal });
    },
  };
}
