import "server-only";
import type { AIProvider, ProviderInfo } from "../types";
import { createGroqProvider, GROQ_DEFAULT_MODEL } from "./groq";
import { localProvider } from "./local";

export { localProvider };

/**
 * Chooses the provider from environment variables. Anything missing or invalid falls back to the
 * built-in provider, so a bad AI config can never break the assistant, let alone the dashboard.
 *
 * To connect another LLM: implement `AIProvider` (see ../types.ts), then add a case below.
 */
/** Groq settings when AI_PROVIDER=groq and a key is present, otherwise null. */
export function resolveGroqConfig(): { apiKey: string; model: string } | null {
  if ((process.env.AI_PROVIDER ?? "").trim().toLowerCase() !== "groq") return null;
  const apiKey = process.env.AI_API_KEY?.trim() || process.env.GROQ_API_KEY?.trim();
  if (!apiKey) return null;
  return { apiKey, model: process.env.AI_MODEL?.trim() || GROQ_DEFAULT_MODEL };
}

export function resolveProvider(): { provider: AIProvider; info: ProviderInfo } {
  const want = (process.env.AI_PROVIDER ?? "local").trim().toLowerCase();
  const local = (problem?: string) => ({
    provider: localProvider,
    info: { id: "local" as const, label: localProvider.label, external: false, problem },
  });

  if (want === "" || want === "local" || want === "none") return local();
  if (want !== "groq") return local(`Unknown AI_PROVIDER “${want}”. Use “groq” or “local”.`);

  const apiKey = process.env.AI_API_KEY?.trim() || process.env.GROQ_API_KEY?.trim();
  if (!apiKey) return local("AI_PROVIDER=groq needs AI_API_KEY (a free key from console.groq.com). Using the built-in assistant.");

  const model = process.env.AI_MODEL?.trim() || GROQ_DEFAULT_MODEL;
  const provider = createGroqProvider({ apiKey, model });
  return { provider, info: { id: provider.id, label: `Groq · ${model}`, external: true } };
}
