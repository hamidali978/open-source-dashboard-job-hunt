import { fmtDate } from "../../time";
import type { CareerContext } from "../types";
import { daysSince, dueText, eventIn, eventWhen, pl } from "./format";

type Item = { score: number; title: string; why: string };

/** Ranks what to do today from the dashboard snapshot. Deterministic and explainable. */
export function suggestPriorities(ctx: CareerContext): string {
  const { today } = ctx;
  const items: Item[] = [];

  // 1. Meetings in the next 48 hours.
  for (const e of ctx.events.filter((x) => x.minutesUntil <= 48 * 60)) {
    const isInterview = e.type === "INTERVIEW";
    const where = [e.company, e.role].filter(Boolean).join(" · ");
    items.push({
      score: (isInterview ? 100 : 80) + Math.max(0, 48 - e.minutesUntil / 60) / 10,
      title: `${isInterview ? "Prepare for" : "Get ready for"} “${e.title}” (${eventWhen(e, today)}, ${eventIn(e.minutesUntil)})`,
      why: [where, e.notes ? `Your notes: ${e.notes}` : "Review the role, research the company and prepare 3 questions to ask."]
        .filter(Boolean)
        .join(". "),
    });
  }

  // 2. Thank-you notes after a recent interview.
  for (const e of ctx.recentEvents.filter((x) => x.type === "INTERVIEW" && x.minutesUntil > -48 * 60)) {
    items.push({
      score: 68,
      title: `Send a thank-you note for “${e.title}”`,
      why: "Within 24–48 hours is ideal. Use the Recruiter message tool to draft it.",
    });
  }

  // 3. Follow-ups: overdue first, then due today.
  const overdue = ctx.followUps.filter((f) => f.due < today);
  const dueToday = ctx.followUps.filter((f) => f.due === today);
  if (overdue.length) {
    const oldest = overdue[0]!;
    items.push({
      score: 72 + Math.min(overdue.length, 8),
      title: `Clear ${pl(overdue.length, "overdue follow-up")}`,
      why: `Oldest: ${oldest.label} (${oldest.sub}), ${dueText(oldest.due, today)}. ${overdue
        .slice(1, 4)
        .map((f) => f.label)
        .join(", ")}${overdue.length > 4 ? "…" : ""}`.trim(),
    });
  }
  if (dueToday.length) {
    items.push({
      score: 60,
      title: `Follow up today: ${dueToday
        .slice(0, 3)
        .map((f) => f.label)
        .join(", ")}${dueToday.length > 3 ? "…" : ""}`,
      why: "These are scheduled for today. Done or snooze them from the dashboard.",
    });
  }

  // 4. Application goal.
  const remaining = Math.max(0, ctx.goal.target - ctx.goal.appliedToday);
  if (remaining > 0) {
    items.push({
      score: 55,
      title: `Send ${pl(remaining, "more application")} (${ctx.goal.appliedToday}/${ctx.goal.target} today)`,
      why:
        ctx.totals.wishlist > 0
          ? `You have ${pl(ctx.totals.wishlist, "role")} in your wishlist ready to apply to.`
          : "Tailor each one to the job description rather than sending in bulk.",
    });
  }

  // 5. Routine.
  const pending = ctx.routine.pending;
  if (ctx.routine.total > 0 && pending.length > 0) {
    const due = pending.filter((p) => p.remindAt && p.remindAt <= ctx.nowHm);
    items.push({
      score: due.length ? 50 : 32,
      title: `Finish your routine (${ctx.routine.done}/${ctx.routine.total} done)`,
      why: `Left: ${pending
        .slice(0, 3)
        .map((p) => p.title)
        .join("; ")}${pending.length > 3 ? "…" : ""}`,
    });
  }

  // 6. Stale applications with no follow-up planned.
  const stale = ctx.applications.filter((a) => {
    if (a.status !== "APPLIED" || a.followUpDate) return false;
    const age = daysSince(a.lastStatusChange ?? a.appliedDate, today);
    return age !== null && age >= 10;
  });
  if (stale.length) {
    items.push({
      score: 40,
      title: `Plan follow-ups for ${pl(stale.length, "stale application")}`,
      why: `No reply for 10+ days and no follow-up date set: ${stale
        .slice(0, 3)
        .map((a) => a.company)
        .join(", ")}${stale.length > 3 ? "…" : ""}.`,
    });
  }

  // 7. High-priority target companies with no application yet.
  const untouched = ctx.companies.filter((c) => c.priority === "HIGH" && c.applications === 0);
  if (untouched.length) {
    items.push({
      score: 35,
      title: `Look for openings at ${untouched
        .slice(0, 3)
        .map((c) => c.name)
        .join(", ")}`,
      why: "High-priority targets you haven't applied to yet. Check their careers pages or find a recruiter there.",
    });
  }

  items.sort((a, b) => b.score - a.score);
  const header = `### Your priorities · ${fmtDate(today)}`;

  if (items.length === 0) {
    return `${header}\n\nNothing urgent is logged right now. Good moment to:\n\n- Add roles you want to apply to (status **Wishlist**)\n- Research a few target companies in the Companies tab\n- Message a recruiter or former colleague`;
  }

  const fmt = (i: Item, n: number) => `${n}. **${i.title}**\n   ${i.why}`;
  const top = items.slice(0, 3).map((i, n) => fmt(i, n + 1));
  const rest = items.slice(3, 8).map((i) => `- **${i.title}**: ${i.why}`);

  const snapshot = `${pl(ctx.totals.pipeline, "application")} in your pipeline, ${ctx.totals.interviewed} interviewed${
    ctx.routine.streak ? `, ${ctx.routine.streak}-day routine streak` : ""
  }.`;

  return [
    header,
    "",
    "**Focus on these first**",
    top.join("\n"),
    rest.length ? `\n**Then, if time allows**\n${rest.join("\n")}` : "",
    `\n_${snapshot}_`,
  ]
    .filter((x) => x !== "")
    .join("\n");
}
