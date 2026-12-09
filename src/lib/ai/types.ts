/**
 * AI Career Assistant: shared types.
 * Client-safe (no server imports). Nothing outside `src/lib/ai`, `src/actions/assistant.ts`,
 * `src/components/assistant` and `src/app/(app)/assistant` depends on this module.
 */

export const RECRUITER_KINDS = ["INTRO", "FOLLOW_UP", "THANK_YOU", "REFERRAL_ASK", "CHECK_IN"] as const;
export type RecruiterKind = (typeof RECRUITER_KINDS)[number];

export const RECRUITER_KIND_LABEL: Record<RecruiterKind, string> = {
  INTRO: "Introduction / cold outreach",
  FOLLOW_UP: "Follow-up on an application",
  THANK_YOU: "Thank-you after an interview",
  REFERRAL_ASK: "Referral / introduction request",
  CHECK_IN: "Check-in on a stalled conversation",
};

export const TONES = ["PROFESSIONAL", "FRIENDLY", "CONCISE"] as const;
export type Tone = (typeof TONES)[number];
export const TONE_LABEL: Record<Tone, string> = {
  PROFESSIONAL: "Professional",
  FRIENDLY: "Friendly",
  CONCISE: "Concise",
};

export type AssistantTask = "chat" | "priorities" | "recruiter_message" | "analyze_job";

export type ChatTurn = { role: "user" | "assistant"; content: string };

export type RecruiterParams = {
  kind: RecruiterKind;
  tone: Tone;
  recipientName?: string;
  company?: string;
  role?: string;
  /** Dubai calendar date (YYYY-MM-DD) the application was sent. */
  appliedDate?: string;
  status?: string;
  /** Free text the user wants woven in. */
  notes?: string;
  /** Short summary of the latest logged conversation with the contact. */
  lastInteraction?: string;
};

export type JobParams = { jobText: string; title?: string; company?: string };

export type AssistantRequest =
  | { task: "chat"; message: string; history: ChatTurn[] }
  | { task: "priorities" }
  | { task: "recruiter_message"; params: RecruiterParams }
  | { task: "analyze_job"; params: JobParams };

/** A message as shown in the UI (serialisable). */
export type AssistantMsg = {
  id: string;
  role: "USER" | "ASSISTANT";
  task: string | null;
  content: string;
  provider: string | null;
  createdAt: string; // ISO
};

// ---------- Snapshot of the dashboard handed to a provider ----------

export type CtxProfile = {
  fullName: string | null;
  headline: string | null;
  summary: string | null;
  skills: string[];
  yearsExperience: number | null;
  targetRoles: string | null;
  currentLocation: string | null;
  visaStatus: string | null;
  expectedSalary: string | null;
  resumeText: string | null;
};

export type CtxApplication = {
  company: string;
  title: string;
  status: string;
  location: string | null;
  salary: string | null;
  source: string | null;
  appliedDate: string | null;
  followUpDate: string | null;
  /** Date of the most recent status change (Dubai), if known. */
  lastStatusChange: string | null;
  recruiterName: string | null;
  notes: string | null;
};

export type CtxFollowUp = {
  kind: "application" | "contact";
  label: string;
  sub: string;
  due: string;
};

export type CtxEvent = {
  title: string;
  type: string;
  date: string; // Dubai ymd
  time: string; // Dubai HH:mm
  minutesUntil: number; // negative = already started
  company: string | null;
  role: string | null;
  location: string | null;
  notes: string | null;
};

export type CtxCompany = {
  name: string;
  priority: string;
  industry: string | null;
  location: string | null;
  applications: number;
  notes: string | null;
};

export type CtxContact = {
  name: string;
  role: string | null;
  company: string | null;
  type: string;
  connectionStatus: string;
  nextFollowUp: string | null;
  lastContactedAt: string | null;
};

/** One day of the user's routine: the tasks scheduled on that date (recurring or one-time). */
export type CtxWeekDay = { day: string; date: string; tasks: { title: string; at: string | null }[] };

/** The plan text the user uploaded (e.g. written in ChatGPT). Verbatim, clipped. */
export type CtxPlan = { title: string; savedOn: string; taskCount: number; text: string };

export type CareerContext = {
  today: string; // Dubai ymd
  nowHm: string; // Dubai HH:mm
  profile: CtxProfile | null;
  goal: { appliedToday: number; target: number };
  totals: {
    total: number;
    pipeline: number;
    interviewed: number;
    offers: number;
    wishlist: number;
    byStatus: Record<string, number>;
  };
  applications: CtxApplication[];
  followUps: CtxFollowUp[];
  events: CtxEvent[];
  recentEvents: CtxEvent[];
  companies: CtxCompany[];
  contacts: CtxContact[];
  routine: {
    done: number;
    total: number;
    pending: { title: string; remindAt: string | null }[];
    last7: { date: string; pct: number }[];
    streak: number;
  };
  /** Mon–Sun of this week, from the active routine tasks. The only source for "what is my routine/plan" answers. */
  routineWeek: CtxWeekDay[];
  /** Latest uploaded plan, or null when none was uploaded. */
  routinePlan: CtxPlan | null;
};

/**
 * The single seam for connecting an LLM.
 * Implement this, register it in `providers/index.ts`, and the rest of the app is unchanged.
 * Implementations must return Markdown, and put any message the user could send inside a
 * fenced block labelled `message` (```message ... ```), which the UI renders with a copy button.
 */
export interface AIProvider {
  readonly id: "local" | "groq";
  readonly label: string;
  generate(req: AssistantRequest, ctx: CareerContext, signal?: AbortSignal): Promise<string>;
}

export type ProviderInfo = {
  id: AIProvider["id"];
  label: string;
  /** true when data is sent to a third-party API */
  external: boolean;
  /** set when an external provider was requested but is misconfigured (the built-in one is used instead) */
  problem?: string;
};
