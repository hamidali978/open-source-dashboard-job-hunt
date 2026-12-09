import { fmtDate, fmtDay } from "../../time";
import { humanize } from "../../utils";
import type { CareerContext, CtxApplication } from "../types";
import { daysSince, dueText, eventIn, eventWhen, list, pl } from "./format";
import { answerPlan, asksAboutPlan } from "./plan";
import { suggestPriorities } from "./priorities";

const CLOSED = new Set(["REJECTED", "WITHDRAWN", "GHOSTED", "ACCEPTED"]);
const eq = (a: string | null | undefined, b: string) => !!a && a.toLowerCase() === b.toLowerCase();

const appLine = (a: CtxApplication, today: string): string => {
  const bits = [humanize(a.status)];
  if (a.appliedDate) bits.push(`applied ${fmtDay(a.appliedDate)}`);
  if (a.followUpDate) bits.push(`follow-up ${fmtDay(a.followUpDate)} (${dueText(a.followUpDate, today)})`);
  if (a.salary) bits.push(a.salary);
  return `**${a.title}** at ${a.company}: ${bits.join(" · ")}`;
};

// ---------- topic answers ----------

function followUps(ctx: CareerContext): string {
  if (!ctx.followUps.length) return "You have **no follow-ups due or overdue**. Set follow-up dates on applications and contacts and they'll show up here.";
  const overdue = ctx.followUps.filter((f) => f.due < ctx.today).length;
  return [
    `### Follow-ups (${ctx.followUps.length}${overdue ? `, ${overdue} overdue` : ""})`,
    list(
      ctx.followUps.map(
        (f) => `**${f.label}**${f.sub ? ` (${f.sub})` : ""}: ${dueText(f.due, ctx.today)}${f.kind === "contact" ? " · contact" : ""}`,
      ),
      12,
    ),
    "",
    "Use the **Recruiter message** tab to draft the follow-up, then mark it done from the dashboard.",
  ].join("\n");
}

function interviews(ctx: CareerContext): string {
  const out: string[] = [];
  if (ctx.events.length) {
    out.push(`### Upcoming (next 14 days): ${ctx.events.length}`);
    for (const e of ctx.events) {
      const company = ctx.companies.find((c) => eq(c.name, e.company ?? ""));
      const app = ctx.applications.find((a) => eq(a.company, e.company ?? "") && eq(a.title, e.role ?? ""));
      const where = [e.company, e.role, e.location].filter(Boolean).join(" · ");
      const prep = [e.notes && `notes: ${e.notes}`, company?.notes && `company research: ${company.notes}`, app?.notes && `application notes: ${app.notes}`]
        .filter(Boolean)
        .join("; ");
      out.push(`- **${e.title}**: ${eventWhen(e, ctx.today)} (${eventIn(e.minutesUntil)}), ${humanize(e.type).toLowerCase()}${where ? ` · ${where}` : ""}${prep ? `\n  Prep: ${prep}` : ""}`);
    }
  } else {
    out.push("You have **no meetings or interviews scheduled** in the next 14 days.");
  }
  const past = ctx.recentEvents;
  if (past.length) {
    out.push("", "### Recent (last 14 days)", list(past.map((e) => `**${e.title}**: ${fmtDay(e.date)}${e.company ? ` · ${e.company}` : ""}`), 5));
  }
  out.push("", `Overall you've reached interview stage on ${pl(ctx.totals.interviewed, "application")}.`);
  return out.join("\n");
}

function pipeline(ctx: CareerContext): string {
  const t = ctx.totals;
  if (t.total === 0 && t.wishlist === 0) return "You haven't logged any applications yet. Add one from the **Applications** page and I can summarise your pipeline.";
  const order = ["WISHLIST", "APPLIED", "SCREENING", "INTERVIEW", "OFFER", "ACCEPTED", "REJECTED", "WITHDRAWN", "GHOSTED"];
  const rows = order.filter((s) => t.byStatus[s]).map((s) => `${humanize(s)}: **${t.byStatus[s]}**`);
  const conv = t.total ? Math.round((t.interviewed / t.total) * 100) : 0;
  const stale = ctx.applications.filter((a) => a.status === "APPLIED" && (daysSince(a.lastStatusChange ?? a.appliedDate, ctx.today) ?? 0) >= 10);
  const out = [
    "### Pipeline overview",
    `**${t.total}** applications submitted, **${t.pipeline}** still active, **${t.interviewed}** reached interview (**${conv}%**), **${t.offers}** offers.`,
    "",
    list(rows),
    "",
    `Today: **${ctx.goal.appliedToday}/${ctx.goal.target}** applications toward your daily goal.`,
  ];
  const recent = ctx.applications.filter((a) => a.status !== "WISHLIST").slice(0, 5);
  if (recent.length) out.push("", "**Most recently updated**", list(recent.map((a) => appLine(a, ctx.today))));
  if (stale.length) out.push("", `**Stale:** ${pl(stale.length, "application")} with no movement for 10+ days (${stale.slice(0, 3).map((a) => a.company).join(", ")}${stale.length > 3 ? "…" : ""}). Worth a follow-up.`);
  return out.join("\n");
}

function companies(ctx: CareerContext): string {
  if (!ctx.companies.length) return "You haven't added any target companies yet. Add some in the **Companies** tab and I can help prioritise them.";
  const none = ctx.companies.filter((c) => c.applications === 0);
  const out = [
    `### Target companies (${ctx.companies.length})`,
    list(ctx.companies.map((c) => `**${c.name}** · ${humanize(c.priority).toLowerCase()} priority${c.industry ? ` · ${c.industry}` : ""} · ${pl(c.applications, "application")}`), 15),
  ];
  const hot = none.filter((c) => c.priority === "HIGH");
  if (hot.length) out.push("", `**High priority with no application yet:** ${hot.map((c) => c.name).join(", ")}.`);
  else if (none.length) out.push("", `**No applications yet:** ${none.slice(0, 5).map((c) => c.name).join(", ")}${none.length > 5 ? "…" : ""}.`);
  return out.join("\n");
}

function routine(ctx: CareerContext): string {
  const r = ctx.routine;
  if (r.total === 0) return "You have no routine tasks scheduled today. Set them up on the **Daily routine** page (there's a one-click starter routine).";
  const avg = r.last7.length ? Math.round(r.last7.reduce((s, d) => s + d.pct, 0) / r.last7.length) : 0;
  const out = [
    "### Daily routine",
    `Today: **${r.done}/${r.total}** done. Streak: **${r.streak}** day${r.streak === 1 ? "" : "s"}. 7-day average completion: **${avg}%**.`,
  ];
  if (r.pending.length) out.push("", "**Still to do**", list(r.pending.map((p) => `${p.title}${p.remindAt ? ` (reminder ${p.remindAt})` : ""}`), 8));
  else out.push("", "All done for today. 🎉");
  return out.join("\n");
}

function contacts(ctx: CareerContext): string {
  if (!ctx.contacts.length) return "You haven't added any contacts yet. Add recruiters and referrals in the **Network** tab.";
  const due = ctx.contacts.filter((c) => c.nextFollowUp && c.nextFollowUp <= ctx.today);
  const out = [`### Network (${ctx.contacts.length} contacts)`];
  if (due.length) out.push("", "**Follow-ups due**", list(due.map((c) => `**${c.name}**${c.company ? ` (${c.company})` : ""}: ${dueText(c.nextFollowUp!, ctx.today)}`)));
  const quiet = ctx.contacts
    .filter((c) => c.lastContactedAt && (daysSince(c.lastContactedAt, ctx.today) ?? 0) >= 21)
    .slice(0, 5);
  if (quiet.length) out.push("", "**Haven't spoken in 3+ weeks**", list(quiet.map((c) => `**${c.name}**${c.company ? ` (${c.company})` : ""}: last contact ${fmtDay(c.lastContactedAt!)}`)));
  const never = ctx.contacts.filter((c) => !c.lastContactedAt && c.connectionStatus !== "NOT_CONNECTED").slice(0, 5);
  if (never.length) out.push("", "**Connected but never messaged**", list(never.map((c) => `**${c.name}**${c.company ? ` (${c.company})` : ""}`)));
  if (out.length === 1) out.push("", "No follow-ups due and nobody has gone quiet. Nice work keeping on top of it.");
  return out.join("\n");
}

// ---------- everything about one company / person ----------

function names(ctx: CareerContext): string[] {
  const set = new Set<string>();
  for (const a of ctx.applications) set.add(a.company);
  for (const c of ctx.companies) set.add(c.name);
  for (const c of ctx.contacts) {
    set.add(c.name);
    if (c.company) set.add(c.company);
  }
  for (const e of [...ctx.events, ...ctx.recentEvents]) if (e.company) set.add(e.company);
  return [...set].filter((n) => n.trim().length >= 3);
}

function entityReport(name: string, ctx: CareerContext): string {
  const company = ctx.companies.find((c) => eq(c.name, name));
  const apps = ctx.applications.filter((a) => eq(a.company, name));
  const evs = [...ctx.events, ...ctx.recentEvents].filter((e) => eq(e.company, name));
  const people = ctx.contacts.filter((c) => eq(c.name, name) || eq(c.company, name));
  const fus = ctx.followUps.filter((f) => eq(f.label, name) || people.some((p) => eq(p.name, f.label)));
  const out = [`### ${company?.name ?? apps[0]?.company ?? people[0]?.name ?? name}`];
  if (company) out.push(`${humanize(company.priority)} priority${company.industry ? ` · ${company.industry}` : ""}${company.location ? ` · ${company.location}` : ""}${company.notes ? `\n_Research:_ ${company.notes}` : ""}`);
  if (apps.length) out.push("", "**Applications**", list(apps.map((a) => appLine(a, ctx.today))));
  if (evs.length) out.push("", "**Meetings**", list(evs.map((e) => `**${e.title}**: ${e.minutesUntil >= 0 ? eventWhen(e, ctx.today) : `${fmtDay(e.date)} (past)`}`)));
  if (people.length) out.push("", "**People**", list(people.map((p) => `**${p.name}**${p.role ? `, ${p.role}` : ""}: ${humanize(p.connectionStatus).toLowerCase()}${p.lastContactedAt ? `, last contact ${fmtDay(p.lastContactedAt)}` : ", no contact logged"}`)));
  if (fus.length) out.push("", "**Follow-ups**", list(fus.map((f) => `${f.label}: ${dueText(f.due, ctx.today)}`)));
  if (out.length === 1) out.push("Nothing else is logged for this yet.");
  return out.join("\n");
}

// ---------- routing ----------

export const HELP = `I'm the **built-in assistant**. I answer from your dashboard data without calling any external AI. Try:

- “What should I focus on today?”
- “Which follow-ups are overdue?”
- “What interviews do I have coming up?”
- “Summarise my pipeline” or “How many applications have I sent?”
- “How is my routine going?”
- “Show my weekly routine” or “What's on Monday?” (from the plan you uploaded)
- “Tell me about <a company or contact name>”

For drafting messages use the **Recruiter message** tab; to compare a job post with your profile use **Analyze job**. Free-form questions beyond this need an LLM provider (see the README).`;

export function answerChat(message: string, ctx: CareerContext): string {
  const q = message.toLowerCase();

  // 1. A named company / person wins over generic intents.
  const hit = names(ctx)
    .filter((n) => q.includes(n.toLowerCase()))
    .sort((a, b) => b.length - a.length)[0];
  if (hit) return entityReport(hit, ctx);

  // 2. Drafting / analysis belongs to the dedicated tools.
  if (/\b(draft|write|compose|generate)\b.*\b(message|email|note|reply)\b|\bcover letter\b|\bjob description\b|\bjd\b|\bresume\b|\bcv\b/.test(q))
    return "I can do that with the dedicated tools above the input box:\n\n- **Recruiter message** drafts intros, follow-ups, thank-yous and referral asks.\n- **Analyze job** compares a pasted job description with your profile.";

  // 2b. "What is my routine / plan / what's on Monday": answered from the real uploaded plan and routine tasks.
  if (asksAboutPlan(q)) return answerPlan(message, ctx);

  const asksFollowUp = /follow[- ]?ups?|overdue/.test(q);
  if (!asksFollowUp && /contact|recruiter|network|connection|referral/.test(q)) return contacts(ctx);
  if (asksFollowUp || /chase|nudge/.test(q)) return followUps(ctx);
  if (/interview|meeting|call|schedule|calendar|upcoming|prep/.test(q)) return interviews(ctx);
  if (/routine|habit|streak|checklist|daily task/.test(q)) return routine(ctx);
  if (/compan(y|ies)|employer|target/.test(q)) return companies(ctx);
  if (/contact|recruiter|network|connection|referral/.test(q)) return contacts(ctx);
  if (/application|pipeline|status|applied|offer|reject|stat|summary|summari[sz]e|overview|how many|progress|conversion/.test(q)) return pipeline(ctx);
  if (/priorit|focus|plan|today|what should|next step|to ?do/.test(q)) return suggestPriorities(ctx);
  if (/^(hi|hello|hey|help|what can you do)\b/.test(q.trim())) return `Hi! It's ${fmtDate(ctx.today)} in Dubai.\n\n${HELP}`;

  return `I couldn't match that to something in your dashboard data.\n\n${HELP}`;
}
