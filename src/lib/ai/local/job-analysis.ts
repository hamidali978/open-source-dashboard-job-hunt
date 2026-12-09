import type { CareerContext, JobParams } from "../types";
import { list } from "./format";
import { SKILLS, hasTerm } from "./skills";

const PREFERRED = /\b(preferred|nice to have|nice-to-have|a plus|is a plus|advantage|desirable|bonus|ideally|beneficial)\b/i;

type Found = { name: string; core: boolean };

function detectSkills(jobText: string): Found[] {
  const lines = jobText.split(/\n|(?<=[.!?])\s+/).filter((l) => l.trim());
  const out: Found[] = [];
  for (const s of SKILLS) {
    let seen = false;
    let core = false;
    for (const line of lines) {
      if (s.aliases.some((a) => hasTerm(line, a))) {
        seen = true;
        if (!PREFERRED.test(line)) core = true;
      }
    }
    if (seen) out.push({ name: s.name, core });
  }
  return out;
}

function requiredYears(jobText: string): number | null {
  const nums: number[] = [];
  for (const line of jobText.split(/\n|(?<=[.!?])\s+/)) {
    if (!/experience/i.test(line)) continue;
    for (const m of line.matchAll(/(\d{1,2})\s*(?:\+|plus)?\s*(?:[-–]\s*\d{1,2}\s*)?(?:years?|yrs?)/gi)) {
      const n = Number(m[1]);
      if (n >= 1 && n <= 25) nums.push(n);
    }
  }
  return nums.length ? Math.min(...nums) : null;
}

/** The sentence/line containing the first match, trimmed to a readable length. */
function sentenceWith(text: string, re: RegExp, max = 140): string | null {
  for (const seg of text.split(/\n|(?<=[.!?])\s+/)) {
    const t = seg.replace(/\s+/g, " ").trim();
    if (t && re.test(t)) {
      const clean = t.replace(/[.\s]+$/, "");
      return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
    }
  }
  return null;
}

/** Just the matched text (e.g. the salary figure). */
function matched(text: string, re: RegExp): string | null {
  const m = re.exec(text);
  return m ? m[0].replace(/\s+/g, " ").trim() : null;
}

export type JobAnalysis = {
  score: number | null;
  matchedCore: string[];
  matchedPreferred: string[];
  missingCore: string[];
  missingPreferred: string[];
  yearsRequired: number | null;
};

/** Pure keyword comparison between a job description and the user's profile/CV text. */
export function compareToProfile(jobText: string, ctx: CareerContext): JobAnalysis {
  const profile = ctx.profile;
  const haystack = `${(profile?.skills ?? []).join("\n")}\n${profile?.headline ?? ""}\n${profile?.summary ?? ""}\n${profile?.resumeText ?? ""}`;
  const found = detectSkills(jobText);

  const matchedCore: string[] = [];
  const matchedPreferred: string[] = [];
  const missingCore: string[] = [];
  const missingPreferred: string[] = [];
  for (const f of found) {
    const def = SKILLS.find((s) => s.name === f.name)!;
    const have = def.aliases.some((a) => hasTerm(haystack, a));
    (have ? (f.core ? matchedCore : matchedPreferred) : f.core ? missingCore : missingPreferred).push(f.name);
  }
  // Custom skills the user listed that the dictionary doesn't know but the JD mentions.
  for (const s of profile?.skills ?? []) {
    const known = SKILLS.some((d) => d.aliases.some((a) => a.toLowerCase() === s.toLowerCase()));
    if (!known && s.length > 1 && hasTerm(jobText, s)) matchedCore.push(s);
  }

  const yearsRequired = requiredYears(jobText);
  const totalWeight = matchedCore.length + missingCore.length + 0.5 * (matchedPreferred.length + missingPreferred.length);
  let score: number | null = null;
  if (profile && haystack.trim() && totalWeight > 0) {
    score = Math.round(((matchedCore.length + 0.5 * matchedPreferred.length) / totalWeight) * 100);
    const years = profile.yearsExperience;
    if (yearsRequired !== null && years !== null && years < yearsRequired - 1) score = Math.max(0, score - 10);
  }
  return { score, matchedCore, matchedPreferred, missingCore, missingPreferred, yearsRequired };
}

function scoreLabel(score: number | null): string {
  if (score === null) return "Not enough information";
  if (score >= 75) return "Strong match";
  if (score >= 50) return "Moderate match";
  return "Weak match";
}

export function analyzeJob(params: JobParams, ctx: CareerContext): string {
  const text = params.jobText;
  const profile = ctx.profile;
  const a = compareToProfile(text, ctx);
  const title = params.title?.trim();
  const company = params.company?.trim();
  const heading = [title, company && `@ ${company}`].filter(Boolean).join(" ") || "this role";

  const out: string[] = [`### Job analysis: ${heading}`, ""];

  // --- Match ---
  const hasProfileData = !!profile && (profile.skills.length > 0 || !!profile.resumeText?.trim());
  if (!hasProfileData) {
    out.push(
      "**Match score:** not available. Add your skills and CV text in the **Profile** panel to compare this job against your background.",
      "",
    );
  } else if (a.score === null) {
    out.push("**Match score:** I couldn't recognise enough specific requirements in this text to score it.", "");
  } else {
    out.push(`**Match: ${a.score}% · ${scoreLabel(a.score)}** _(keyword-based estimate)_`, "");
  }

  if (a.matchedCore.length || a.matchedPreferred.length) {
    out.push("**Where you line up**");
    out.push(list([...a.matchedCore.map((s) => `${s} (required)`), ...a.matchedPreferred.map((s) => `${s} (nice to have)`)], 12));
    out.push("");
  }
  if (a.missingCore.length || a.missingPreferred.length) {
    out.push("**Gaps: asked for, not found in your profile or CV**");
    out.push(list([...a.missingCore.map((s) => `${s} (required)`), ...a.missingPreferred.map((s) => `${s} (nice to have)`)], 12));
    out.push(
      "_If you do have this experience, add it to your skills/CV so it shows up. If not, address it honestly in your cover note, e.g. by pointing to related experience._",
      "",
    );
  }

  // --- Experience ---
  if (a.yearsRequired !== null) {
    const y = profile?.yearsExperience ?? null;
    out.push(
      `**Experience asked:** ${a.yearsRequired}+ years.${
        y === null ? " Set your years of experience in your profile to compare." : y >= a.yearsRequired ? ` You have ${y}, which meets it.` : ` You have ${y}, so you're ${a.yearsRequired - y} short. Emphasise the depth of your recent work.`
      }`,
      "",
    );
  }

  // --- Dubai / UAE specifics ---
  const notes: string[] = [];
  const salary = matched(text, /(?:aed|dhs?\.?|dirhams?)\s?[\d,]+(?:\s?(?:-|–|to)\s?(?:aed\s?)?[\d,]+)?\s?k?(?:\s?(?:per month|monthly|\/month|per annum|annual|p\.a\.))?/i);
  if (salary) notes.push(`Salary mentioned: “${salary}”${profile?.expectedSalary ? `. Your target: ${profile.expectedSalary}.` : "."}`);
  else notes.push(`No salary listed${profile?.expectedSalary ? `. Your target is ${profile.expectedSalary}, so raise it early with the recruiter` : ". Ask for the range early"}.`);

  const visa = sentenceWith(text, /visa|sponsor|work permit|relocation|golden visa/i);
  if (visa) notes.push(`Visa/relocation wording: “${visa}”${profile?.visaStatus ? `. Your status: ${profile.visaStatus}.` : "."}`);
  if (/(uae|emirati)\s+nationals?|emirati(?:s)?\s+only|emiratis?ation|emiratiz/i.test(text))
    notes.push("Mentions UAE nationals/Emiratisation. Confirm whether the role is open to expatriates before investing time.");
  if (/(?:uae|gcc|gulf|middle east|local market)\s+(?:market\s+)?experience/i.test(text))
    notes.push("Prefers UAE/GCC experience. Lead with any regional exposure you have.");
  if (/arabic/i.test(text)) {
    const req = /arabic[^.\n]{0,40}(?:required|essential|mandatory|fluent)|(?:required|essential|mandatory|fluent)[^.\n]{0,40}arabic/i.test(text);
    notes.push(`Arabic is mentioned${req ? " as a requirement" : " (looks optional)"}.`);
  }
  const mode = /hybrid/i.test(text) ? "hybrid" : /remote|work from home/i.test(text) ? "remote-friendly" : /on-?site|office-based/i.test(text) ? "on-site" : null;
  if (mode) notes.push(`Work mode: ${mode}.`);
  if (/immediate(?:ly)?\s+(?:join|start|available)|urgent(?:ly)?\s+(?:hiring|required|need)/i.test(text))
    notes.push("Wants an immediate joiner. Be ready to state your notice period.");
  if (/own (?:car|transport|vehicle)|driving licen[sc]e/i.test(text)) notes.push("Requires own transport / a UAE driving licence.");
  if (/commission[- ]only|unpaid|no (?:base )?salary|registration fee|training fee|pay (?:for|to) (?:training|apply)/i.test(text))
    notes.push("⚠ Possible red flag: commission-only, unpaid or fee-based wording. Verify the employer and base pay before proceeding.");

  out.push("**UAE-specific checks**", list(notes), "");

  // --- Next steps ---
  const steps: string[] = [];
  const topKeywords = [...a.matchedCore, ...a.matchedPreferred].slice(0, 6);
  if (topKeywords.length) steps.push(`Mirror these in your CV and cover note, where they're true for you: ${topKeywords.join(", ")}.`);
  if (a.missingCore.length) steps.push(`Decide how you'll handle the gaps (${a.missingCore.slice(0, 3).join(", ")}) before you apply.`);
  steps.push(company ? `Research ${company}: recent news, team and careers page. Save notes in the Companies tab.` : "Research the company and save notes in the Companies tab.");
  steps.push("Log it in Applications (use **Wishlist** if you're not applying yet) and set a follow-up date 5–7 days out.");
  out.push("**Suggested next steps**", steps.map((s, i) => `${i + 1}. ${s}`).join("\n"));

  out.push("", "_This is a keyword comparison, not a judgement of fit. Connect an LLM provider (see README) for deeper reading of the role._");
  return out.join("\n");
}
