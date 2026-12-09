import { fmtDay } from "../../time";
import { RECRUITER_KIND_LABEL, TONE_LABEL, type CareerContext, type RecruiterParams, type Tone } from "../types";
import { clamp, firstName } from "./format";

const LINKEDIN_LIMIT = 300;

type Draft = { subject: string; paragraphs: Record<Tone, string[]> };

/** Template-based drafts. Anything in [brackets] is a placeholder the user must fill in. */
export function draftRecruiterMessage(p: RecruiterParams, ctx: CareerContext): string {
  const profile = ctx.profile;
  const name = profile?.fullName?.trim() || "[Your name]";
  const first = firstName(p.recipientName);
  const role = p.role?.trim() || "";
  const company = p.company?.trim() || "";
  const roleOr = role || "[role]";
  const companyOr = company || "[company]";
  const applied = p.appliedDate ? ` on ${fmtDay(p.appliedDate)}` : "";
  const loc = profile?.currentLocation?.trim();
  const target = profile?.targetRoles?.split(/[,;\n]/)[0]?.trim() || "";

  // "a Senior Accountant with 8+ years of experience in IFRS, budgeting and forecasting"
  const skills = (profile?.skills ?? []).slice(0, 3);
  const skillText = skills.length > 1 ? `${skills.slice(0, -1).join(", ")} and ${skills[skills.length - 1]}` : (skills[0] ?? "");
  const bits = [
    profile?.headline?.trim() ? `a ${profile.headline.trim()}` : "",
    profile?.yearsExperience ? `${profile.yearsExperience}+ years of experience` : "",
    skillText ? `focused on ${skillText}` : "",
  ].filter(Boolean);
  const credential = bits.length ? bits.join(" with ").replace(" with focused on", ", focused on") : "[one line about your background]";
  const shortCred = profile?.headline?.trim() || "[your title]";

  const generic = !p.recipientName?.trim();
  const greet: Record<Tone, string> = {
    PROFESSIONAL: first ? `Dear ${first},` : p.kind === "INTRO" || p.kind === "REFERRAL_ASK" ? "Hello," : "Dear Hiring Team,",
    FRIENDLY: first ? `Hi ${first},` : "Hi there,",
    CONCISE: first ? `Hi ${first},` : "Hi there,",
  };
  const close: Record<Tone, string> = {
    PROFESSIONAL: `Kind regards,\n${name}`,
    FRIENDLY: `Thanks so much,\n${name}`,
    CONCISE: `Thanks,\n${name}`,
  };
  const extra = p.notes?.trim();
  const summaryLine = profile?.summary?.trim() ? `A bit about me: ${clamp(profile.summary.trim().replace(/\s+/g, " "), 220)}` : "";

  let d: Draft;
  switch (p.kind) {
    case "INTRO":
      d = {
        subject: target ? `Introduction: ${target}` : "Introduction and CV",
        paragraphs: {
          PROFESSIONAL: [
            `I hope you're well. I'm ${credential}${loc ? `, based in ${loc}` : ""}, and I'm currently exploring ${target ? `${target} opportunities` : "new opportunities"} in the UAE${company ? `, including at ${company}` : ""}.`,
            summaryLine,
            "I've attached my CV. If you're working on any relevant roles, or could point me to the right person, I'd be grateful for a short call.",
          ],
          FRIENDLY: [
            `Hope you're having a good week! I'm ${credential}${loc ? ` (based in ${loc})` : ""}, and I'm looking for ${target ? `${target} roles` : "my next role"} in the UAE${company ? `, ${company} especially` : ""}.`,
            summaryLine,
            "My CV is attached. If anything relevant comes across your desk, I'd love to chat for a few minutes.",
          ],
          CONCISE: [
            `I'm ${shortCred}${profile?.yearsExperience ? ` (${profile.yearsExperience}+ yrs)` : ""}, looking for ${target ? `${target} roles` : "new roles"} in the UAE. CV attached. Open to a quick call if you have anything relevant.`,
          ],
        },
      };
      break;
    case "FOLLOW_UP":
      d = {
        subject: `Following up: ${roleOr} application${company ? ` – ${company}` : ""}`,
        paragraphs: {
          PROFESSIONAL: [
            `I hope you're well. I applied for the ${roleOr} position at ${companyOr}${applied} and wanted to follow up on its status.`,
            `I remain very interested in the role and believe my background as ${shortCred}${profile?.yearsExperience ? ` with ${profile.yearsExperience}+ years of experience` : ""} aligns well with the requirements.`,
            "Please let me know if there's anything further I can provide. I'd welcome the chance to discuss the role.",
          ],
          FRIENDLY: [
            `Hope your week is going well! I applied for the ${roleOr} role at ${companyOr}${applied} and wanted to check in on how things are progressing.`,
            "I'm still really excited about the opportunity. Happy to share anything else that would help.",
          ],
          CONCISE: [`I applied for ${roleOr} at ${companyOr}${applied}. Could you share an update on the process? Happy to send anything else you need.`],
        },
      };
      break;
    case "THANK_YOU": {
      const detail = extra || "[Add one specific thing you discussed and how your experience connects to it.]";
      d = {
        subject: `Thank you: ${roleOr} interview`,
        paragraphs: {
          PROFESSIONAL: [
            `Thank you for taking the time to speak with me about the ${roleOr} position at ${companyOr}. I enjoyed learning more about the team and the role, and our conversation strengthened my interest.`,
            detail,
            "Please let me know if I can provide anything further. I look forward to hearing about the next steps.",
          ],
          FRIENDLY: [
            `Thanks so much for chatting with me about the ${roleOr} role at ${companyOr}. I really enjoyed the conversation and came away even more excited.`,
            detail,
            "Let me know if there's anything else I can send over. Looking forward to what's next!",
          ],
          CONCISE: [`Thank you for your time on the ${roleOr} interview at ${companyOr}. ${detail} I look forward to next steps.`],
        },
      };
      break;
    }
    case "REFERRAL_ASK":
      d = {
        subject: `Quick favour: ${roleOr} at ${companyOr}`,
        paragraphs: {
          PROFESSIONAL: [
            `I hope you're well. I noticed ${companyOr} is hiring for ${roleOr} and I'm applying. Given your connection to the company, would you be open to referring me or pointing me to the right person?`,
            `For context, I'm ${credential}. I'm happy to send my CV and a short summary to make it easy for you. No pressure if it isn't a fit; I'd appreciate your advice either way.`,
          ],
          FRIENDLY: [
            `Hope you're doing well! I saw ${companyOr} is hiring for ${roleOr} and I'm applying. Would you be open to referring me or pointing me to the right person?`,
            `Quick background: I'm ${credential}. I can send over my CV and a short blurb to make it painless. And no worries at all if it's not possible.`,
          ],
          CONCISE: [`I'm applying for ${roleOr} at ${companyOr}. Could you refer me or point me to the right person? I can send my CV and a short blurb. Thanks either way.`],
        },
      };
      break;
    case "CHECK_IN": {
      const ref = p.lastInteraction ? `our last conversation (${clamp(p.lastInteraction, 90)})` : "our previous conversation";
      d = {
        subject: `Checking in${role ? `: ${role}` : ""}`,
        paragraphs: {
          PROFESSIONAL: [
            `I hope you're well. I wanted to check in following ${ref}${company ? ` regarding opportunities at ${company}` : ""}. I'm still actively interested and available.`,
            "Is there any update, or anything I can provide to help move things forward?",
          ],
          FRIENDLY: [
            `Hope all is well! Just checking in after ${ref}${company ? ` about ${company}` : ""}. I'm still keen and available.`,
            "Anything new on your side, or anything I can send to help?",
          ],
          CONCISE: [`Checking in after ${ref}${company ? ` (${company})` : ""}. Still interested and available. Any update?`],
        },
      };
      break;
    }
  }

  const body = (tone: Tone) => {
    const paras = [...d.paragraphs[tone]];
    // Free-text notes: THANK_YOU already uses them as its detail paragraph.
    if (extra && p.kind !== "THANK_YOU") paras.splice(Math.max(1, paras.length - 1), 0, extra);
    return `${greet[tone]}\n\n${paras.filter(Boolean).join("\n\n")}\n\n${close[tone]}`;
  };

  const message = `Subject: ${d.subject}\n\n${body(p.tone)}`;
  const recipient = p.recipientName?.trim() ? ` for **${p.recipientName.trim()}**` : "";
  const out: string[] = [`Here's a **${TONE_LABEL[p.tone].toLowerCase()}** draft${recipient}. _${RECRUITER_KIND_LABEL[p.kind]}_`, ""];

  if (p.kind === "INTRO") {
    const hi = `Hi ${first ?? "there"},`;
    const note =
      p.tone === "CONCISE"
        ? `${hi} I'm ${shortCred}${profile?.yearsExperience ? ` (${profile.yearsExperience}+ yrs)` : ""}, exploring ${target || "new"} roles in the UAE. Happy to connect and share my CV.`
        : `${hi} I'm ${credential}${loc ? `, based in ${loc}` : ""}. I'm exploring ${target ? `${target} roles` : "new opportunities"} in the UAE${company ? ` and admire ${company}` : ""}. I'd value connecting and hearing about suitable openings.`;
    const trimmed = clamp(note, LINKEDIN_LIMIT);
    out.push(`**LinkedIn connection note** (${trimmed.length}/${LINKEDIN_LIMIT} characters)`, "```message", trimmed, "```", "", "**Email version**");
  }
  out.push("```message", message, "```", "");

  const tips = [
    "Replace anything in [square brackets] and attach your latest CV before sending.",
    "Mid-morning on a weekday (Dubai time) is a safe window. Avoid Friday afternoons and weekends.",
  ];
  if (generic && p.kind !== "CHECK_IN") tips.push("Add the recipient's name. A personalised first line gets noticeably more replies.");
  if (!profile?.headline || !profile.skills.length) tips.push("Complete your profile (headline, skills, years of experience) and I'll personalise the drafts further.");
  out.push("**Before you send**", tips.map((t) => `- ${t}`).join("\n"));
  return out.join("\n");
}
