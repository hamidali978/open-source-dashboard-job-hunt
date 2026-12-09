/** Pure helpers (client + server) that turn pasted text into form fields. Never throw. */

export type ParsedJob = { company: string; title: string; location: string; jobUrl: string; source: string };

const URL_RE = /https?:\/\/[^\s<>"']+/i;

function sourceOf(url: string): string {
  let host = "";
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
  if (host.includes("linkedin.")) return "LinkedIn";
  if (host.includes("bayt.")) return "Bayt";
  if (host.includes("naukrigulf.")) return "Naukrigulf";
  if (host.includes("gulftalent.")) return "GulfTalent";
  if (host.includes("indeed.")) return "Indeed";
  return "Company website";
}

const clean = (s: string) => s.replace(/\s+/g, " ").replace(/^[\s\-–|:,]+|[\s\-–|:,]+$/g, "").trim();

/**
 * Accepts a job link, "Title at Company", "Title - Company", "Company hiring Title in Dubai",
 * or any mix (a link plus a pasted page title). Whatever can't be worked out is left empty.
 */
export function parseJobInput(raw: string): ParsedJob {
  const text = raw.trim();
  const urlMatch = URL_RE.exec(text);
  const jobUrl = urlMatch ? urlMatch[0].replace(/[.,;)]+$/, "") : "";
  const rest = (urlMatch ? text.replace(urlMatch[0], " ") : text).split(/\n/).map((l) => l.trim()).find(Boolean) ?? "";

  // Strip site suffixes such as "| LinkedIn".
  const line = clean(rest.replace(/\s*[|\-–]\s*(?:LinkedIn|Bayt\.com|Bayt|Indeed(?:\.com)?|GulfTalent|Naukrigulf)\s*$/i, ""));

  let company = "";
  let title = "";
  let location = "";

  const hiring = /^(.+?)\s+(?:is\s+)?hiring\s+(.+?)(?:\s+in\s+(.+))?$/i.exec(line);
  if (hiring) {
    company = clean(hiring[1]!);
    title = clean(hiring[2]!);
    location = clean(hiring[3] ?? "");
  } else if (line) {
    const m = /^(.+?)\s+(?:at|@)\s+(.+)$/i.exec(line) ?? /^(.+?)\s+[-–|]\s+(.+)$/.exec(line);
    if (m) {
      title = clean(m[1]!);
      company = clean(m[2]!.replace(/\s+[-–|]\s+.*$/, ""));
    } else {
      title = clean(line);
    }
  }
  return { company, title, location, jobUrl, source: jobUrl ? sourceOf(jobUrl) : "" };
}

export type ParsedPerson = { name: string; linkedin: string; slug: string };

/** A LinkedIn profile link or a plain name. */
export function parsePersonInput(raw: string): ParsedPerson {
  const text = raw.trim();
  const m = /linkedin\.com\/(?:in|pub)\/([^/?#\s]+)/i.exec(text);
  if (!m) return { name: clean(text), linkedin: "", slug: "" };
  let slug = m[1]!;
  try {
    slug = decodeURIComponent(slug);
  } catch {
    /* keep raw */
  }
  const name = slug
    .replace(/-[0-9a-f]{6,}$/i, "") // trailing profile id, e.g. -1a2b3c4d
    .replace(/-\d+$/, "")
    .split("-")
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(" ");
  return { name, linkedin: `https://www.linkedin.com/in/${slug}`, slug: slug.toLowerCase() };
}
