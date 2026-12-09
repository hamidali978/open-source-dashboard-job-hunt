"use server";

import { z } from "zod";
import { prisma } from "@/lib/db";
import { safeAction, fail, refresh, type ActionResult } from "@/lib/action";
import { PRIORITY_RANK } from "@/lib/constants";
import { extractBulkWithAI } from "@/lib/bulk-ai";
import { MAX_BULK_ROWS, cleanRows, type BulkKind, type BulkRow } from "@/lib/bulk-parse";
import { getSettings } from "@/lib/data/settings";
import { ProviderError } from "@/lib/ai/providers/groq";
import { resolveGroqConfig } from "@/lib/ai/providers";
import { addDays, dateFromYmd, ymd } from "@/lib/time";
import { applicationSchema, companySchema, contactSchema } from "@/lib/validation";

const kindSchema = z.enum(["jobs", "companies", "contacts"]);

/** Optional: let Groq read messy text. The built-in reader is always available. */
export async function readBulkWithAI(kind: string, text: string): Promise<ActionResult<{ rows: BulkRow[] }>> {
  return safeAction<{ rows: BulkRow[] }>(async () => {
    const k = kindSchema.safeParse(kind);
    if (!k.success) return fail("Unknown list type.");
    const cfg = resolveGroqConfig();
    if (!cfg || !(await getSettings()).aiEnabled) return fail("AI reading isn't set up. Add a free Groq key (see README) or use the built-in reader.");
    if (typeof text !== "string" || text.trim().length < 3) return fail("Paste the text first.");
    try {
      const rows = await extractBulkWithAI(cfg, k.data, text, AbortSignal.timeout(45_000));
      if (!rows.length) return fail("The AI didn't find anything in that text. Try the built-in reader.");
      return { ok: true, data: { rows } };
    } catch (e) {
      console.error("[bulk] AI extraction failed:", e instanceof Error ? e.message : e);
      return fail(e instanceof ProviderError ? e.userMessage : "The AI answer couldn't be read. Try the built-in reader.");
    }
  });
}

type Result = { added: number; skipped: number; invalid: number; companiesAdded: number };

const lc = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();
const linkKey = (s: string | null | undefined) => lc(s).replace(/^https?:\/\/(www\.)?/, "").replace(/\/+$/, "");
const compact = (r: BulkRow) => Object.fromEntries(Object.entries(r).filter(([, v]) => typeof v === "string" && v.trim() !== ""));

/** Runs `fn` over items a few at a time (keeps Atlas round trips low without flooding it). */
async function inChunks<T>(items: T[], fn: (item: T) => Promise<unknown>, size = 10) {
  for (let i = 0; i < items.length; i += size) await Promise.all(items.slice(i, i + size).map(fn));
}

/** Saves the reviewed rows. Rows that already exist are skipped, never duplicated. */
export async function importBulk(kind: string, fd: FormData): Promise<ActionResult<Result>> {
  return safeAction<Result>(async () => {
    const k = kindSchema.safeParse(kind);
    if (!k.success) return fail("Unknown list type.");
    let rows: BulkRow[];
    try {
      const parsed = z.array(z.record(z.string(), z.string())).max(MAX_BULK_ROWS).parse(JSON.parse(String(fd.get("rows") ?? "[]")));
      rows = parsed;
    } catch {
      return fail("Couldn't read the list. Preview it again.");
    }
    if (!rows.length) return fail("Select at least one row.");

    const out: Result = { added: 0, skipped: 0, invalid: 0, companiesAdded: 0 };
    const kd: BulkKind = k.data;

    if (kd === "jobs") {
      const status = fd.get("status") === "APPLIED" ? "APPLIED" : "WISHLIST";
      const addCompanies = fd.get("addCompanies") === "on";
      const valid: z.infer<typeof applicationSchema>[] = [];
      for (const r of cleanRows("jobs", rows)) {
        const p = applicationSchema.safeParse({ ...compact(r), status });
        if (p.success) valid.push(p.data);
        else out.invalid++;
      }
      const existing = await prisma.application.findMany({ select: { company: true, title: true } });
      const have = new Set(existing.map((a) => `${lc(a.company)}|${lc(a.title)}`));
      const fresh = valid.filter((v) => {
        const key = `${lc(v.company)}|${lc(v.title)}`;
        if (have.has(key)) return false;
        have.add(key);
        return true;
      });
      out.skipped = valid.length - fresh.length;

      const companies = await prisma.company.findMany({ select: { id: true, name: true } });
      const byName = new Map(companies.map((c) => [lc(c.name), c.id]));
      if (addCompanies) {
        const names = [...new Map(fresh.filter((v) => !byName.has(lc(v.company))).map((v) => [lc(v.company), v.company])).values()];
        await inChunks(names, async (name) => {
          try {
            const c = await prisma.company.create({ data: { name, priority: "MEDIUM", priorityRank: PRIORITY_RANK.MEDIUM } });
            byName.set(lc(name), c.id);
            out.companiesAdded++;
          } catch {
            const c = await prisma.company.findFirst({ where: { name: { equals: name, mode: "insensitive" } }, select: { id: true } });
            if (c) byName.set(lc(name), c.id);
          }
        });
      }
      const today = ymd();
      await inChunks(fresh, (v) =>
        prisma.application.create({
          data: {
            company: v.company,
            companyId: byName.get(lc(v.company)) ?? null,
            title: v.title,
            location: v.location ?? null,
            salary: v.salary ?? null,
            jobUrl: v.jobUrl ?? null,
            source: v.source ?? null,
            notes: v.notes ?? null,
            status,
            appliedDate: status === "WISHLIST" ? null : dateFromYmd(today),
            followUpDate: status === "WISHLIST" ? null : dateFromYmd(addDays(today, 7)),
            statusEvents: { create: { status } },
          },
        }),
      );
      out.added = fresh.length;
    } else if (kd === "companies") {
      const valid: z.infer<typeof companySchema>[] = [];
      for (const r of cleanRows("companies", rows)) {
        const p = companySchema.safeParse(compact(r));
        if (p.success) valid.push(p.data);
        else out.invalid++;
      }
      const have = new Set((await prisma.company.findMany({ select: { name: true } })).map((c) => lc(c.name)));
      const fresh = valid.filter((v) => !have.has(lc(v.name)) && have.add(lc(v.name)));
      out.skipped = valid.length - fresh.length;
      await inChunks(fresh, async (v) => {
        const c = await prisma.company.create({
          data: {
            name: v.name,
            website: v.website ?? null,
            linkedin: v.linkedin ?? null,
            careersUrl: v.careersUrl ?? null,
            location: v.location ?? null,
            industry: v.industry ?? null,
            priority: v.priority,
            priorityRank: PRIORITY_RANK[v.priority],
            notes: v.notes ?? null,
          },
        });
        // Link applications that were logged before this company was tracked.
        await prisma.application.updateMany({ where: { company: { equals: c.name, mode: "insensitive" }, companyId: null }, data: { companyId: c.id } });
      });
      out.added = fresh.length;
    } else {
      const valid: z.infer<typeof contactSchema>[] = [];
      for (const r of cleanRows("contacts", rows)) {
        const p = contactSchema.safeParse(compact(r));
        if (p.success) valid.push(p.data);
        else out.invalid++;
      }
      const existing = await prisma.contact.findMany({ select: { name: true, company: true, linkedin: true } });
      const have = new Set(existing.flatMap((c) => [c.linkedin ? `in|${linkKey(c.linkedin)}` : "", `${lc(c.name)}|${lc(c.company)}`].filter(Boolean)));
      const fresh = valid.filter((v) => {
        const keys = [v.linkedin ? `in|${linkKey(v.linkedin)}` : "", `${lc(v.name)}|${lc(v.company)}`].filter(Boolean);
        if (keys.some((x) => have.has(x))) return false;
        keys.forEach((x) => have.add(x));
        return true;
      });
      out.skipped = valid.length - fresh.length;
      await inChunks(fresh, (v) =>
        prisma.contact.create({
          data: {
            name: v.name,
            role: v.role ?? null,
            company: v.company ?? null,
            type: v.type,
            email: v.email ?? null,
            phone: v.phone ?? null,
            linkedin: v.linkedin ?? null,
            connectionStatus: v.connectionStatus,
            notes: v.notes ?? null,
          },
        }),
      );
      out.added = fresh.length;
    }

    if (out.added === 0 && out.skipped === 0) return fail("None of the rows could be saved. Check the highlighted fields.");
    refresh();
    return { ok: true, data: out };
  });
}
