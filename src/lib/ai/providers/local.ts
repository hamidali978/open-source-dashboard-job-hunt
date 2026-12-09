import type { AIProvider } from "../types";
import { answerChat } from "../local/chat";
import { analyzeJob } from "../local/job-analysis";
import { suggestPriorities } from "../local/priorities";
import { draftRecruiterMessage } from "../local/recruiter";

/**
 * Built-in, deterministic assistant. No network, no API key, no cost.
 * Always available, and used as the fallback when an external provider fails.
 */
export const localProvider: AIProvider = {
  id: "local",
  label: "Built-in assistant",
  async generate(req, ctx) {
    switch (req.task) {
      case "chat":
        return answerChat(req.message, ctx);
      case "priorities":
        return suggestPriorities(ctx);
      case "recruiter_message":
        return draftRecruiterMessage(req.params, ctx);
      case "analyze_job":
        return analyzeJob(req.params, ctx);
    }
  },
};
