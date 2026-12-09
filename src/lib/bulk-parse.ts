/**
 * Turns text pasted from ChatGPT (markdown tables, CSV/TSV, "Label: value" blocks, bullet or numbered lines)
 * into rows for jobs, companies or contacts. Pure and deterministic; the user reviews every row before saving.
 */
import { parseJobInput } from "./quick-parse";

export type BulkKind = "jobs" | "companies" | "contacts";
export type BulkRow = Record<string, string>;

export const BULK_FIELDS: Record<BulkKind, string[]> = {
  jobs: ["title", "company", "location", "jobUrl", "source", "salary", "notes"],
  companies: ["name", "industry", "location", "website", "linkedin", "careersUrl", "priority", "notes"],
  contacts: ["name", "role", "company", "linkedin", "email", "phone", "type", "notes"],
};
export const BULK_REQUIRED: Record<BulkKind, string[]> = { jobs: ["title", "company"], companies: ["name"], contacts: ["name"] };
export const MAX_BULK_ROWS = 100;

const URL_FIELDS = new Set(["jobUrl", "website", "linkedin", "careersUrl"]);

/** Header / label (letters only, lower case) -> field. */
const SYN: Record<BulkKind, Record<string, string>> = {
  jobs: {
    company: "company", companyname: "company", employer: "company", organization: "company", organisation: "company", hiringcompany: "company",
    jobtitle: "title", title: "title", role: "title", position: "title", job: "title", vacancy: "title", designation: "title", roletitle: "title",
    location: "location", city: "location", emirate: "location", place: "location", joblocation: "location",
    link: "jobUrl", url: "jobUrl", joblink: "jobUrl", joburl: "jobUrl", applylink: "jobUrl", apply: "jobUrl", applicationlink: "jobUrl", weblink: "jobUrl", postinglink: "jobUrl",
    source: "source", platform: "source", site: "source", portal: "source", jobboard: "source", board: "source",
    salary: "salary", pay: "salary", compensation: "salary", package: "salary", salaryrange: "salary",
    notes: "notes", note: "notes", why: "notes", fit: "notes", whyfit: "notes", whyitfits: "notes", whyitfit: "notes", whythisrole: "notes", comments: "notes", remarks: "notes", details: "notes", match: "notes", description: "notes", requirements: "notes", keyskills: "notes", skills: "notes",
  },
  companies: {
    company: "name", companyname: "name", name: "name", organization: "name", organisation: "name",
    industry: "industry", sector: "industry", category: "industry", type: "industry",
    location: "location", city: "location", headquarters: "location", hq: "location", area: "location", office: "location", officelocation: "location",
    website: "website", site: "website", web: "website", url: "website", domain: "website",
    linkedin: "linkedin", linkedinurl: "linkedin", linkedinpage: "linkedin",
    careers: "careersUrl", careerspage: "careersUrl", careersurl: "careersUrl", careerlink: "careersUrl", careerslink: "careersUrl", jobspage: "careersUrl", careersite: "careersUrl",
    priority: "priority", fit: "priority", rank: "priority",
    notes: "notes", note: "notes", why: "notes", whytarget: "notes", description: "notes", about: "notes", remarks: "notes", techstack: "notes", stack: "notes", details: "notes", comments: "notes", hiring: "notes", roles: "notes",
  },
  contacts: {
    name: "name", fullname: "name", contact: "name", person: "name", recruiter: "name", recruitername: "name", contactname: "name",
    role: "role", title: "role", position: "role", designation: "role", jobtitle: "role",
    company: "company", organization: "company", organisation: "company", employer: "company", agency: "company", firm: "company",
    linkedin: "linkedin", linkedinurl: "linkedin", profile: "linkedin", profilelink: "linkedin", linkedinprofile: "linkedin",
    email: "email", emailaddress: "email", mail: "email",
    phone: "phone", mobile: "phone", whatsapp: "phone", number: "phone", contactnumber: "phone", tel: "phone",
    type: "type", category: "type",
    notes: "notes", note: "notes", remarks: "notes", comments: "notes", details: "notes", speciality: "notes", specialty: "notes", focus: "notes",
  },
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");
/** Exact header match first; otherwise the longest known name the header starts with ("Why it fits" -> notes). */
function fieldFor(kind: BulkKind, label: string): string | undefined {
  const n = norm(label);
  const table = SYN[kind];
  if (table[n]) return table[n];
  const key = Object.keys(table)
    .filter((k) => k.length >= 4 && n.startsWith(k))
    .sort((a, b) => b.length - a.length)[0];
  return key ? table[key] : undefined;
}

// ---------- small helpers ----------

const URL_RE = /https?:\/\/[^\s<>"')\]]+/i;
const EMAIL_RE = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
const PHONE_RE = /(?:\+|00)\s?\d[\d\s().-]{7,16}\d/;
const EMPTY = /^(?:n\/?a|none|null|-+|—|–|unknown|not (?:listed|available|specified)|tbd)$/i;
const TITLE_KW = /\b(engineer|developer|analyst|manager|designer|specialist|officer|lead|consultant|intern|architect|administrator|executive|accountant|coordinator|associate|director|programmer|tester|qa|devops|scientist|sde|swe|full[- ]?stack|back[- ]?end|front[- ]?end|mern|node\.?js|react|python|java|support|assistant|representative|supervisor|technician)\b/i;
const PERSON_ROLE_KW = /\b(recruit\w*|talent|hr|human resources|acquisition|headhunter|staffing|sourcer|manager|director|head|lead|vp|chief|cto|ceo|founder|partner|consultant|engineer|developer)\b/i;
const LOCATION_RE = /\b(dubai|abu dhabi|sharjah|ajman|fujairah|ras al[- ]khaimah|rak|umm al[- ]quwain|uae|united arab emirates|remote|hybrid|deira|difc|jlt|jvc|business bay|al ?khabaisi|hor al ?anz|internet city|media city|silicon oasis|al quoz|bur dubai|downtown)\b/i;

const clean = (s: string) =>
  s
    .replace(/\s+/g, " ")
    .replace(/^[\s\-–—:|.,;*#>]+|[\s\-–—:|,;*]+$/g, "")
    .trim();

const stripMd = (s: string) =>
  s
    .replace(/\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/g, (_m, t: string, u: string) => (t.trim() ? `${t} ${u}` : u))
    .replace(/\*\*|__|`/g, "")
    .replace(/(^|\s)[*_](\S[^*_]*?)[*_](?=\s|$)/g, "$1$2")
    .replace(/^[\p{Extended_Pictographic}️‍\s]+/u, "")
    .replace(/\s+/g, " ")
    .trim();

function sourceOf(url: string): string {
  let host = "";
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
  if (host.includes("linkedin.")) return "LinkedIn";
  if (host.includes("bayt.")) return "Bayt";
  if (host.includes("naukrigulf.")) return "NaukriGulf";
  if (host.includes("gulftalent.")) return "GulfTalent";
  if (host.includes("indeed.")) return "Indeed";
  return "Company website";
}

const firstUrl = (s: string) => URL_RE.exec(s)?.[0].replace(/[.,;]+$/, "") ?? "";

// ---------- tables (markdown / TSV / CSV) ----------

function splitCsv(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i]!;
    if (q) {
      if (c === '"' && line[i + 1] === '"') (cur += '"'), i++;
      else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ",") (out.push(cur), (cur = ""));
    else cur += c;
  }
  out.push(cur);
  return out;
}

function splitRow(line: string, mode: "pipe" | "tab" | "csv"): string[] {
  if (mode === "pipe") {
    const cells = line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|");
    return cells.map((c) => c.trim());
  }
  return (mode === "tab" ? line.split("\t") : splitCsv(line)).map((c) => c.trim());
}

function rowFromCells(kind: BulkKind, map: (string | undefined)[], cells: string[]): BulkRow {
  const row: BulkRow = {};
  map.forEach((f, i) => {
    if (!f) return;
    const raw = cells[i] ?? "";
    const text = stripMd(raw);
    if (!text || EMPTY.test(text)) return;
    const value = URL_FIELDS.has(f) ? firstUrl(raw.replace(/\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/g, "$1")) || (/^[\w.-]+\.[a-z]{2,}(\/\S*)?$/i.test(text) ? text : "") : text;
    if (!value) return;
    row[f] = f === "notes" && row.notes ? `${row.notes} · ${value}` : value;
  });
  return row;
}

function parseTables(kind: BulkKind, lines: string[]): BulkRow[] {
  const rows: BulkRow[] = [];
  let i = 0;
  while (i < lines.length) {
    const l = lines[i]!;
    const mode: "pipe" | "tab" | "csv" | null = l.trim().startsWith("|") && l.includes("|", 1) ? "pipe" : l.includes("\t") ? "tab" : /^[^,]*,[^,]*,/.test(l) && !/[.!?]\s*$/.test(l) ? "csv" : null;
    if (!mode) {
      i++;
      continue;
    }
    // A table is a run of consecutive lines of the same shape.
    let j = i;
    const isMode = (s: string) => (mode === "pipe" ? s.trim().startsWith("|") : mode === "tab" ? s.includes("\t") : s.includes(","));
    while (j < lines.length && isMode(lines[j]!)) j++;
    const block = lines.slice(i, j);
    i = j;
    if (block.length < 2) continue;
    const header = splitRow(block[0]!, mode);
    const map = header.map((h) => fieldFor(kind, stripMd(h)));
    if (map.filter(Boolean).length < (mode === "csv" ? 2 : 1)) continue;
    for (const line of block.slice(1)) {
      const cells = splitRow(line, mode);
      if (cells.every((c) => /^:?-{2,}:?$/.test(c) || c === "")) continue; // |---|---|
      const row = rowFromCells(kind, map, cells);
      if (Object.keys(row).length) rows.push(row);
    }
  }
  return rows;
}

// ---------- "Label: value" blocks ----------

const LABEL_RE = /^(?:[-*•–]\s*)?(?:\*\*|__)?([A-Za-z][A-Za-z /&]{1,28}?)(?:\*\*|__)?\s*[:：]\s*(?:\*\*|__)?\s*(.*)$/;

function parseKeyValue(kind: BulkKind, raw: string[]): BulkRow[] {
  const rows: BulkRow[] = [];
  let cur: BulkRow = {};
  let headline = "";
  const flush = () => {
    if (headline && !BULK_REQUIRED[kind].every((f) => cur[f])) {
      const multi = SPLIT.test(headline) || /\s(?:at|@)\s/i.test(headline) || /,\s/.test(headline);
      if (multi) {
        const fromHead = parseLine(kind, headline);
        if (fromHead) for (const [k, v] of Object.entries(fromHead)) if (!cur[k]) cur[k] = v;
      } else if (kind === "jobs") {
        // "**1. Careem**" above "Job Title: Backend Engineer" names the company.
        if (cur.title && !cur.company) cur.company = headline;
        else if (cur.company && !cur.title) cur.title = headline;
      } else if (!cur[BULK_REQUIRED[kind][0]!]) {
        cur[BULK_REQUIRED[kind][0]!] = headline;
      }
    }
    if (Object.keys(cur).length) rows.push(cur);
    cur = {};
    headline = "";
  };
  let kvLines = 0;
  for (const line of raw) {
    const t = line.trim();
    if (!t) {
      if (Object.keys(cur).length) flush();
      continue;
    }
    const m = LABEL_RE.exec(t);
    const f = m ? fieldFor(kind, m[1]!) : undefined;
    if (m && f) {
      kvLines++;
      const rawVal = m[2]!;
      const value = stripMd(rawVal);
      if (cur[f] !== undefined && f !== "notes") flush();
      if (!value || EMPTY.test(value)) continue;
      const v = URL_FIELDS.has(f) ? firstUrl(rawVal) || value : value;
      cur[f] = f === "notes" && cur.notes ? `${cur.notes} · ${v}` : v;
    } else {
      // A numbered line or heading starts a new record: "1. Careem — Backend Engineer".
      if (Object.keys(cur).length) flush();
      headline = clean(stripMd(t.replace(/^#{1,6}\s+/, "")).replace(/^(?:\d+[.)]\s*|[-*•]\s+)/, ""));
    }
  }
  flush();
  return kvLines >= 2 ? rows : [];
}

// ---------- single lines ----------

const SPLIT = /\s+[—–|]\s+|\s+-\s+|\s*\|\s*/;

/** "Name (detail)" or "Name (detail): more" -> the text without the parentheses, and the parenthesised part. */
function stripParens(text: string): { text: string; paren: string } {
  const end = /\(([^()]+)\)\s*$/.exec(text);
  if (end) return { text: text.slice(0, end.index).trim(), paren: end[1]!.trim() };
  const mid = /^(.+?)\s*\(([^()]+)\)\s*[:\-–—]\s*(.+)$/.exec(text);
  return mid ? { text: `${mid[1]} — ${mid[3]}`, paren: mid[2]!.trim() } : { text, paren: "" };
}

function parseLine(kind: BulkKind, line: string): BulkRow | null {
  const url = firstUrl(line);
  const email = EMAIL_RE.exec(line)?.[0] ?? "";
  let rest = line.replace(URL_RE, " ").replace(EMAIL_RE, " ");
  const phone = kind === "contacts" ? PHONE_RE.exec(rest)?.[0] ?? "" : "";
  if (phone) rest = rest.replace(phone, " ");
  rest = clean(stripMd(rest));
  if (!rest && !url) return null;

  const row: BulkRow = {};

  if (kind === "jobs") {
    const { text, paren } = stripParens(rest);
    if (paren) {
      if (LOCATION_RE.test(paren)) row.location = paren;
      else if (/\bAED\b|\bk\b|salary|\d{4,}/i.test(paren)) row.salary = paren;
      else row.notes = paren;
    }
    const parts = text.split(SPLIT).map(clean).filter(Boolean);
    if (parts.length <= 1) {
      const j = parseJobInput(text);
      if (j.title) row.title = j.title;
      if (j.company) row.company = j.company;
      if (j.location && !row.location) row.location = j.location;
    } else {
      const left: string[] = [];
      for (const p of parts) {
        if (LOCATION_RE.test(p) && !TITLE_KW.test(p) && !row.location) row.location = p;
        else if (/\bAED\b|\bsalary\b/i.test(p) && !row.salary) row.salary = p;
        else left.push(p);
      }
      const ti = left.findIndex((p) => TITLE_KW.test(p));
      if (ti >= 0) {
        row.title = left[ti]!;
        const others = left.filter((_, i) => i !== ti);
        if (others[0]) row.company = others[0];
        if (others.length > 1) row.notes = [row.notes, ...others.slice(1)].filter(Boolean).join(" · ");
      } else {
        row.title = left[0] ?? "";
        if (left[1]) row.company = left[1];
        if (left.length > 2) row.notes = left.slice(2).join(" · ");
      }
      // "Backend Engineer at Careem" inside the title part.
      if (row.title && !row.company) {
        const j = parseJobInput(row.title);
        if (j.company) (row.title = j.title), (row.company = j.company);
      }
    }
    if (url) {
      row.jobUrl = url;
      row.source = sourceOf(url);
    }
  } else if (kind === "companies") {
    const { text, paren } = stripParens(rest);
    if (paren) (LOCATION_RE.test(paren) ? (row.location = paren) : (row.notes = paren));
    const colon = /^([^:]{2,60}?):\s+(.+)$/.exec(text);
    const parts = colon && !SPLIT.test(text) ? [colon[1]!, colon[2]!] : text.split(SPLIT).map(clean).filter(Boolean);
    row.name = parts[0] ?? "";
    for (const p of parts.slice(1).flatMap((x) => (x.length <= 60 ? x.split(/,\s+/) : [x]))) {
      if (!row.location && p.split(" ").length <= 4 && LOCATION_RE.test(p)) row.location = p;
      else if (!row.industry && p.length <= 40 && p.split(" ").length <= 4 && !/[.!?]$/.test(p)) row.industry = p;
      else row.notes = [row.notes, p].filter(Boolean).join(" · ");
    }
    if (url) {
      if (/linkedin\./i.test(url)) row.linkedin = url;
      else if (/career|jobs\.|\/jobs/i.test(url)) row.careersUrl = url;
      else row.website = url;
    }
    if (/\b(high|top|tier ?1|dream)\s+priority\b/i.test(line)) row.priority = "HIGH";
  } else {
    const { text, paren } = stripParens(rest);
    const parts = text.split(SPLIT).map(clean).filter(Boolean);
    let head = parts[0] ?? "";
    const tail = parts.slice(1);
    // "Rohan Mehta, Technical Recruiter, Tabby": comma separated when there are no dashes or bars.
    if (!tail.length && head.includes(",")) {
      const bits = head.split(/,\s+/).map(clean).filter(Boolean);
      head = bits[0] ?? "";
      tail.push(...bits.slice(1));
    }
    row.name = head;
    const addRoleCompany = (p: string) => {
      const at = /^(.+?)\s+(?:at|@)\s+(.+)$/i.exec(p);
      if (at) return void ((row.role ||= clean(at[1]!)), (row.company ||= clean(at[2]!)));
      if (!row.role && PERSON_ROLE_KW.test(p)) row.role = p;
      else if (!row.company) row.company = p;
      else row.notes = [row.notes, p].filter(Boolean).join(" · ");
    };
    if (paren) addRoleCompany(paren);
    tail.forEach(addRoleCompany);
    if (url) row.linkedin = /linkedin\./i.test(url) ? url : row.linkedin ?? "";
    if (email) row.email = email;
    if (phone) row.phone = clean(phone);
  }

  for (const k of Object.keys(row)) if (!row[k] || EMPTY.test(row[k]!)) delete row[k];
  return Object.keys(row).length ? row : null;
}

const INTRO = /^(?:here(?:'s| is| are)|sure|below|these|note|let me|i(?:'ll| can| have)?\b|tip|summary|total|overall|next steps|would you|if you|you can|let know|hope)/i;

function parseLines(kind: BulkKind, raw: string[]): BulkRow[] {
  const lines = raw.map((l) => l.trim()).filter(Boolean);
  const isItem = (l: string) => /^(?:[-*•–]|\d+[.)])\s+/.test(l);
  const hasItems = lines.some(isItem);
  const rows: BulkRow[] = [];
  for (const l of lines) {
    if (/^#{1,6}\s/.test(l) || /^(?:\*\*|__)[^*_]+(?:\*\*|__):?$/.test(l) || /[:：]\s*$/.test(l)) continue; // headings
    if (hasItems && !isItem(l)) continue;
    const body = l.replace(/^(?:[-*•–]|\d+[.)])\s+/, "");
    if (!hasItems && (body.length > 160 || INTRO.test(body))) continue;
    const r = parseLine(kind, body);
    if (r) rows.push(r);
  }
  return rows;
}

// ---------- normalisation ----------

const PRIORITY: [RegExp, string][] = [
  [/high|top|tier ?1|strong|best|dream|a\b/i, "HIGH"],
  [/low|tier ?3|backup/i, "LOW"],
  [/medium|mid|tier ?2|moderate|b\b/i, "MEDIUM"],
];

function finish(kind: BulkKind, row: BulkRow): BulkRow {
  const r: BulkRow = {};
  for (const f of BULK_FIELDS[kind]) if (row[f]) r[f] = row[f]!.replace(/\s+/g, " ").trim();
  if (kind === "jobs") {
    if (r.jobUrl && !/^https?:\/\//i.test(r.jobUrl)) r.jobUrl = `https://${r.jobUrl}`;
    if (r.jobUrl && !r.source) r.source = sourceOf(r.jobUrl);
    if (r.title && !r.company) {
      const j = parseJobInput(r.title);
      if (j.company) (r.title = j.title), (r.company = j.company);
    }
  } else if (kind === "companies") {
    if (r.website && /linkedin\./i.test(r.website)) (r.linkedin ||= r.website), delete r.website;
    if (r.website && /career|\/jobs/i.test(r.website) && !r.careersUrl) (r.careersUrl = r.website), delete r.website;
    if (r.priority) r.priority = PRIORITY.find(([re]) => re.test(r.priority!))?.[1] ?? "";
    if (!r.priority) delete r.priority;
  } else {
    if (r.linkedin && !/^https?:\/\//i.test(r.linkedin)) r.linkedin = `https://${r.linkedin}`;
    const t = (r.type ?? "").toLowerCase();
    const basis = `${t} ${r.role ?? ""}`;
    r.type = /referral/.test(t) ? "REFERRAL" : /peer/.test(t) ? "PEER" : /hiring manager|manager|director|head|lead|vp|chief|cto|ceo/i.test(basis) && !/recruit|talent|hr\b/i.test(basis) ? "HIRING_MANAGER" : /recruit|talent|hr\b|human resources|acquisition|headhunt|staffing|agency/i.test(basis) ? "RECRUITER" : /developer|engineer/i.test(basis) ? "PEER" : "";
    if (!r.type) delete r.type;
  }
  return r;
}

/** Keep known fields, tidy values, drop unusable and duplicate rows, cap the count. */
export function cleanRows(kind: BulkKind, rows: BulkRow[]): BulkRow[] {
  const seen = new Set<string>();
  const out: BulkRow[] = [];
  for (const row of rows) {
    const r = finish(kind, row);
    if (!BULK_REQUIRED[kind].some((f) => r[f])) continue; // nothing usable
    const key = BULK_REQUIRED[kind].map((f) => (r[f] ?? "").toLowerCase()).join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(r);
    if (out.length >= MAX_BULK_ROWS) break;
  }
  return out;
}

/** Parse pasted text into rows of the given kind. Never throws. */
export function parseBulk(kind: BulkKind, src: string): BulkRow[] {
  try {
    const raw = src.slice(0, 80_000).replace(/\r\n?/g, "\n").split("\n");
    const nonEmpty = raw.filter((l) => l.trim() && !/^```/.test(l.trim()) && !/^[-*_=]{3,}$/.test(l.trim()));
    let rows = parseTables(kind, nonEmpty);
    if (!rows.length) rows = parseKeyValue(kind, raw.filter((l) => !/^```/.test(l.trim())));
    if (!rows.length) rows = parseLines(kind, nonEmpty);

    return cleanRows(kind, rows);
  } catch {
    return [];
  }
}
