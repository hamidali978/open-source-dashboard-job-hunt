import { z } from "zod";
import {
  ApplicationStatus,
  Channel,
  ConnectionStatus,
  ContactType,
  EventType,
  Priority,
  Recurrence,
} from "@prisma/client";
import { isHm, isYmd } from "./time";

// ---------- primitives ----------

const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

const text = (max: number) => z.preprocess(blank, z.string().trim().max(max).optional());

const required = (label: string, max: number) =>
  z
    .string({ required_error: `${label} is required`, invalid_type_error: `${label} is required` })
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} is too long`);

/** Accepts "example.com" or full URLs; only http(s) is allowed (no javascript: etc.). */
const url = z.preprocess(
  (v) => {
    const b = blank(v);
    if (typeof b !== "string") return b;
    const t = b.trim();
    return /^https?:\/\//i.test(t) ? t : `https://${t}`;
  },
  z
    .string()
    .max(500)
    .url("Enter a valid URL")
    .refine((u) => /^https?:\/\//i.test(u), "Only http(s) links are allowed")
    .optional(),
);

const email = z.preprocess(blank, z.string().trim().max(200).email("Enter a valid email").optional());

const ymdOpt = z.preprocess(blank, z.string().refine(isYmd, "Invalid date").optional());

const hmOpt = z.preprocess(blank, z.string().refine(isHm, "Use HH:mm").optional());

const localDateTime = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Invalid date/time")
  .refine((s) => isYmd(s.slice(0, 10)), "Invalid date/time");

const checkbox = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());

/** MongoDB ObjectId: 24 hex chars. Rejecting anything else avoids Prisma P2023 errors. */
export const idSchema = z.string().regex(/^[0-9a-f]{24}$/i, "Invalid id");

// ---------- entities ----------

export const applicationSchema = z.object({
  company: required("Company", 120),
  title: required("Job title", 160),
  location: text(120),
  salary: text(120),
  jobUrl: url,
  source: text(60),
  appliedDate: ymdOpt,
  status: z.nativeEnum(ApplicationStatus).default("APPLIED"),
  followUpDate: ymdOpt,
  recruiterName: text(120),
  recruiterEmail: email,
  recruiterPhone: text(40),
  recruiterLinkedin: url,
  notes: text(5000),
});

export const companySchema = z.object({
  name: required("Company name", 120),
  website: url,
  linkedin: url,
  careersUrl: url,
  location: text(120),
  industry: text(120),
  priority: z.nativeEnum(Priority).default("MEDIUM"),
  notes: text(5000),
});

export const contactSchema = z.object({
  name: required("Name", 120),
  role: text(120),
  company: text(120),
  type: z.nativeEnum(ContactType).default("RECRUITER"),
  email,
  phone: text(40),
  linkedin: url,
  connectionStatus: z.nativeEnum(ConnectionStatus).default("NOT_CONNECTED"),
  nextFollowUp: ymdOpt,
  notes: text(5000),
});

export const interactionSchema = z.object({
  channel: z.nativeEnum(Channel).default("LINKEDIN"),
  summary: required("Summary", 2000),
  occurredAt: z.preprocess(blank, localDateTime.optional()),
  nextFollowUp: ymdOpt,
});

export const eventSchema = z
  .object({
    title: required("Title", 160),
    type: z.nativeEnum(EventType).default("INTERVIEW"),
    startsAt: localDateTime,
    endsAt: z.preprocess(blank, localDateTime.optional()),
    location: text(300),
    notes: text(2000),
    applicationId: z.preprocess(blank, idSchema.optional()),
  })
  .refine((v) => !v.endsAt || v.endsAt > v.startsAt, {
    message: "End must be after start",
    path: ["endsAt"],
  });

export const routineSchema = z
  .object({
    title: required("Title", 160),
    notes: text(500),
    recurrence: z.nativeEnum(Recurrence).default("DAILY"),
    daysOfWeek: z.array(z.coerce.number().int().min(0).max(6)).default([]),
    onceDate: ymdOpt,
    remindAt: hmOpt,
    active: checkbox,
  })
  .superRefine((v, ctx) => {
    if (v.recurrence === "CUSTOM" && v.daysOfWeek.length === 0) {
      ctx.addIssue({ code: "custom", path: ["daysOfWeek"], message: "Pick at least one day" });
    }
    if (v.recurrence === "ONCE" && !v.onceDate) {
      ctx.addIssue({ code: "custom", path: ["onceDate"], message: "Pick a date" });
    }
  });

export const settingsSchema = z.object({
  dailyApplicationGoal: z.coerce.number().int().min(1, "Min 1").max(100, "Max 100"),
  meetingReminderMinutes: z.array(z.coerce.number().int().min(1).max(10080)).max(10).default([]),
  followUpReminderTime: z.string().refine(isHm, "Use HH:mm"),
  notificationsEnabled: checkbox,
  soundEnabled: checkbox,
  aiEnabled: checkbox,
});

// ---------- FormData helper ----------

export function formToObject(fd: FormData, arrayKeys: string[] = []): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of new Set(fd.keys())) {
    if (key.startsWith("$ACTION")) continue;
    const values = fd.getAll(key).filter((v): v is string => typeof v === "string");
    out[key] = arrayKeys.includes(key) ? values : values[0];
  }
  for (const k of arrayKeys) out[k] ??= [];
  return out;
}
