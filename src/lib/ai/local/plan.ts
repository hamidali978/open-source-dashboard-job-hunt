import { WEEKDAY_FULL } from "../../constants";
import { findDays } from "../../plan-parse";
import { addDays, fmtDate, fmtDay, weekdayOf } from "../../time";
import type { CareerContext, CtxWeekDay } from "../types";

const NONE = `You haven't uploaded a plan or set up routine tasks yet.

Open **Daily routine → Import plan**, paste the plan you wrote in ChatGPT (or upload it as a text file), check the tasks it finds, and add them. After that I can tell you your routine by day, and quote the plan back to you.`;

const hasAnyTask = (w: CtxWeekDay[]) => w.some((d) => d.tasks.length);

function source(ctx: CareerContext): string {
  const p = ctx.routinePlan;
  return p
    ? `From your uploaded plan **“${p.title}”** (saved ${fmtDate(p.savedOn)}) and any tasks you added yourself.`
    : "From your **Daily routine** tasks (no plan text has been uploaded).";
}

function dayBlock(d: CtxWeekDay, today: string): string {
  const head = `**${d.day} ${fmtDay(d.date)}${d.date === today ? " (today)" : ""}**`;
  if (!d.tasks.length) return `${head}\n- _Nothing scheduled_`;
  return `${head}\n${d.tasks.map((t) => `- ${t.at ? `${t.at} ` : ""}${t.title}`).join("\n")}`;
}

/** Does this question ask about the user's plan/routine content (rather than today's progress)? */
export function asksAboutPlan(q: string): boolean {
  if (/\b(interview|meeting|call|follow[- ]?up|application)s?\b/.test(q) && !/\b(plan|routine)\b/.test(q)) return false;
  if (/\b(uploaded|upload|chatgpt|timetable|weekly (routine|plan|schedule)|week'?s? (routine|plan|schedule)|my (plan|routine|schedule)|the plan|plan for|routine (for|on)|what('?s| is| do i have) (planned|scheduled|on))\b/.test(q)) {
    // "How is my routine going" is about progress, handled elsewhere.
    return !/\b(going|streak|completion|completed|progress|checklist|how (am|is|are))\b/.test(q) || /\b(uploaded|plan)\b/.test(q);
  }
  const dayAsked = findDays(q).length > 0 || /\b(tomorrow|today|tonight|this week|weekend)\b/.test(q);
  return dayAsked && /\b(routine|plan|schedule|tasks?|habits?)\b/.test(q) && !/\b(going|streak|progress|done)\b/.test(q);
}

export function answerPlan(message: string, ctx: CareerContext): string {
  const q = message.toLowerCase();
  const plan = ctx.routinePlan;

  if (!plan && !hasAnyTask(ctx.routineWeek)) return NONE;

  // The original text, verbatim.
  if (plan && /\b(original|full text|verbatim|what did i (upload|paste|write)|show (me )?(the |my )?(uploaded |whole |full )?(plan|text)|uploaded (text|plan|file))\b/.test(q)) {
    const shown = plan.text.length > 4000 ? `${plan.text.slice(0, 4000)}\n…` : plan.text;
    return [`### Your uploaded plan: ${plan.title}`, `Saved ${fmtDate(plan.savedOn)}. This is the text exactly as you uploaded it${plan.text.length > 4000 ? " (shortened here; the full text is on the Daily routine page)" : ""}.`, "", "```text", shown, "```"].join("\n");
  }

  // Specific day(s), "today", "tomorrow". "Today"/"tomorrow" are matched by date; weekday names by the week shown.
  const byDate = (date: string): CtxWeekDay =>
    ctx.routineWeek.find((d) => d.date === date) ?? { day: WEEKDAY_FULL[weekdayOf(date)] ?? "", date, tasks: [] };
  let blocks: CtxWeekDay[] = [];
  let heading = "Your routine";
  if (/\btomorrow\b/.test(q)) {
    blocks = [byDate(addDays(ctx.today, 1))];
    heading = "Your routine for tomorrow";
  } else if (/\b(today|tonight)\b/.test(q) && !findDays(q).length) {
    blocks = [byDate(ctx.today)];
    heading = "Your routine for today";
  } else {
    let days = findDays(q);
    if (/\bweekend\b/.test(q) && !days.length) days = [6, 0];
    blocks = days.map((wd) => ctx.routineWeek.find((d) => d.day === WEEKDAY_FULL[wd])).filter((d): d is CtxWeekDay => !!d);
    if (days.length === 1) heading = `Your ${WEEKDAY_FULL[days[0]!]} routine`;
  }

  if (blocks.length) {
    return [`### ${heading}`, source(ctx), "", blocks.map((d) => dayBlock(d, ctx.today)).join("\n\n")].join("\n");
  }

  const weekRange = ctx.routineWeek.length ? ` (${fmtDay(ctx.routineWeek[0]!.date)} to ${fmtDay(ctx.routineWeek[ctx.routineWeek.length - 1]!.date)})` : "";
  const out = [`### Your weekly routine${weekRange}`, source(ctx), "", ctx.routineWeek.map((d) => dayBlock(d, ctx.today)).join("\n\n")];
  out.push("", "Ask about a day (“what's on Wednesday?”) or say “show my uploaded plan” to see the original text. Change tasks on the **Daily routine** page.");
  return out.join("\n");
}
