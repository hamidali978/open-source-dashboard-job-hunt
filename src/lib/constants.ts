import type {
  ApplicationStatus,
  Channel,
  ConnectionStatus,
  ContactType,
  EventType,
  Priority,
  Recurrence,
} from "@prisma/client";

export const APPLICATION_STATUSES: ApplicationStatus[] = [
  "WISHLIST",
  "APPLIED",
  "SCREENING",
  "INTERVIEW",
  "OFFER",
  "ACCEPTED",
  "REJECTED",
  "WITHDRAWN",
  "GHOSTED",
];

/** Statuses where a follow-up still makes sense. */
export const ACTIVE_STATUSES: ApplicationStatus[] = ["WISHLIST", "APPLIED", "SCREENING", "INTERVIEW", "OFFER"];

/** Statuses counted as "in the pipeline". */
export const PIPELINE_STATUSES: ApplicationStatus[] = ["APPLIED", "SCREENING", "INTERVIEW", "OFFER"];

export const INTERVIEW_REACHED: ApplicationStatus[] = ["INTERVIEW", "OFFER", "ACCEPTED"];
export const OFFER_REACHED: ApplicationStatus[] = ["OFFER", "ACCEPTED"];
export const RESPONDED: ApplicationStatus[] = ["SCREENING", "INTERVIEW", "OFFER", "ACCEPTED", "REJECTED"];

export const STATUS_STYLES: Record<ApplicationStatus, string> = {
  WISHLIST: "bg-slate-100 text-slate-700 ring-slate-200",
  APPLIED: "bg-sky-50 text-sky-700 ring-sky-200",
  SCREENING: "bg-violet-50 text-violet-700 ring-violet-200",
  INTERVIEW: "bg-amber-50 text-amber-700 ring-amber-200",
  OFFER: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  ACCEPTED: "bg-emerald-100 text-emerald-800 ring-emerald-300",
  REJECTED: "bg-rose-50 text-rose-700 ring-rose-200",
  WITHDRAWN: "bg-slate-100 text-slate-500 ring-slate-200",
  GHOSTED: "bg-slate-100 text-slate-500 ring-slate-200",
};

export const STATUS_BAR: Record<ApplicationStatus, string> = {
  WISHLIST: "bg-slate-400",
  APPLIED: "bg-sky-500",
  SCREENING: "bg-violet-500",
  INTERVIEW: "bg-amber-500",
  OFFER: "bg-emerald-500",
  ACCEPTED: "bg-emerald-700",
  REJECTED: "bg-rose-500",
  WITHDRAWN: "bg-slate-300",
  GHOSTED: "bg-slate-300",
};

export const PRIORITIES: Priority[] = ["HIGH", "MEDIUM", "LOW"];
export const PRIORITY_STYLES: Record<Priority, string> = {
  HIGH: "bg-rose-50 text-rose-700 ring-rose-200",
  MEDIUM: "bg-amber-50 text-amber-700 ring-amber-200",
  LOW: "bg-slate-100 text-slate-600 ring-slate-200",
};

export const CONTACT_TYPES: ContactType[] = ["RECRUITER", "HIRING_MANAGER", "REFERRAL", "PEER", "OTHER"];
export const CONNECTION_STATUSES: ConnectionStatus[] = [
  "NOT_CONNECTED",
  "REQUEST_SENT",
  "CONNECTED",
  "IN_CONVERSATION",
];
export const CONNECTION_STYLES: Record<ConnectionStatus, string> = {
  NOT_CONNECTED: "bg-slate-100 text-slate-600 ring-slate-200",
  REQUEST_SENT: "bg-amber-50 text-amber-700 ring-amber-200",
  CONNECTED: "bg-sky-50 text-sky-700 ring-sky-200",
  IN_CONVERSATION: "bg-emerald-50 text-emerald-700 ring-emerald-200",
};

export const CHANNELS: Channel[] = ["LINKEDIN", "EMAIL", "PHONE", "WHATSAPP", "MEETING", "OTHER"];

export const EVENT_TYPES: EventType[] = ["INTERVIEW", "CALL", "MEETING", "NETWORKING", "OTHER"];
export const EVENT_STYLES: Record<EventType, string> = {
  INTERVIEW: "bg-amber-50 text-amber-700 ring-amber-200",
  CALL: "bg-sky-50 text-sky-700 ring-sky-200",
  MEETING: "bg-violet-50 text-violet-700 ring-violet-200",
  NETWORKING: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  OTHER: "bg-slate-100 text-slate-600 ring-slate-200",
};

export const RECURRENCES: Recurrence[] = ["DAILY", "WEEKDAYS", "CUSTOM", "ONCE"];
export const RECURRENCE_LABEL: Record<Recurrence, string> = {
  DAILY: "Every day",
  WEEKDAYS: "Weekdays (Mon–Fri)",
  CUSTOM: "Custom days",
  ONCE: "One-time",
};

export const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
export const WEEKDAY_FULL = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

export const REMINDER_OPTIONS = [5, 10, 15, 30, 60, 120, 1440] as const;
export function reminderLabel(min: number): string {
  if (min === 1440) return "1 day before";
  if (min >= 60) return `${min / 60} hr before`;
  return `${min} min before`;
}

export const JOB_SOURCES = [
  "LinkedIn",
  "Bayt",
  "Naukrigulf",
  "GulfTalent",
  "Indeed",
  "Company website",
  "Recruiter",
  "Referral",
  "Other",
];

export const PAGE_SIZE = 20;

export const STARTER_ROUTINE: { title: string; recurrence: Recurrence; remindAt?: string }[] = [
  { title: "Review new job listings (LinkedIn / Bayt / GulfTalent)", recurrence: "WEEKDAYS", remindAt: "09:00" },
  { title: "Send tailored applications", recurrence: "WEEKDAYS", remindAt: "10:00" },
  { title: "Follow up on pending applications", recurrence: "WEEKDAYS", remindAt: "14:00" },
  { title: "Reach out to 3 recruiters / contacts", recurrence: "WEEKDAYS", remindAt: "15:00" },
  { title: "Interview prep / skill practice", recurrence: "DAILY", remindAt: "18:00" },
  { title: "Update tracker & plan tomorrow", recurrence: "WEEKDAYS", remindAt: "20:00" },
];

/** Key of the single Settings / Profile document. */
export const SINGLETON_ID = "singleton";

/** MongoDB sorts enums alphabetically, so priority is also stored as a number. */
export const PRIORITY_RANK: Record<Priority, number> = { LOW: 1, MEDIUM: 2, HIGH: 3 };
