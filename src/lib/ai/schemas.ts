import { z } from "zod";
import { RECRUITER_KINDS, TONES } from "./types";

const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const text = (max: number) => z.preprocess(blank, z.string().trim().max(max).optional());
const id = z.preprocess(blank, z.string().regex(/^[0-9a-f]{24}$/i, "Invalid id").optional());

export const assistantRequestSchema = z.discriminatedUnion("task", [
  z.object({
    task: z.literal("chat"),
    message: z.string().trim().min(1, "Type a question first").max(2000, "Keep it under 2,000 characters"),
  }),
  z.object({ task: z.literal("priorities") }),
  z.object({
    task: z.literal("recruiter_message"),
    kind: z.enum(RECRUITER_KINDS),
    tone: z.enum(TONES).default("PROFESSIONAL"),
    applicationId: id,
    contactId: id,
    recipientName: text(120),
    notes: text(1000),
  }),
  z.object({
    task: z.literal("analyze_job"),
    jobText: z
      .string()
      .trim()
      .min(60, "Paste the full job description (at least a few sentences)")
      .max(15000, "That's too long. Trim it to under 15,000 characters"),
    title: text(160),
    company: text(120),
  }),
]);

export type AssistantInput = z.infer<typeof assistantRequestSchema>;

const skillList = z.preprocess(
  (v) => {
    if (typeof v !== "string") return [];
    const seen = new Set<string>();
    return v
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter((s) => {
        const k = s.toLowerCase();
        if (!s || seen.has(k)) return false;
        seen.add(k);
        return true;
      });
  },
  z.array(z.string().max(40, "Each skill must be under 40 characters")).max(80, "Up to 80 skills"),
);

export const profileSchema = z.object({
  fullName: text(120),
  headline: text(160),
  summary: text(1500),
  skills: skillList,
  yearsExperience: z.preprocess(blank, z.coerce.number().int().min(0, "Min 0").max(60, "Max 60").optional()),
  targetRoles: text(300),
  currentLocation: text(120),
  visaStatus: text(120),
  expectedSalary: text(120),
  resumeText: text(20000),
});
