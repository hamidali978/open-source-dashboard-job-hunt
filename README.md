# Dubai Job Hunt

A personal job-search command center. Next.js 15 (App Router) · TypeScript · Tailwind CSS · MongoDB (Atlas) · Prisma. One full-stack app: no separate backend, no containers.

## Features

| Area | What you get |
|---|---|
| **Dashboard** | Totals, pipeline, interview/offer counts, follow-ups due, meetings in the next 7 days, a daily-goal gauge, routine progress, 14-day activity chart, quick actions |
| **Applications** | Company, title, location, salary, URL, source, applied date, recruiter details, status, follow-up date, notes. Add / edit / delete, search, status filter, "follow-ups due" filter, sorting, pagination. Status changes are recorded for reports |
| **Companies** | Target list with website, LinkedIn, careers page, location, industry, priority, research notes. Applications auto-link by company name |
| **Network** | Recruiters, hiring managers, referrals. Connection status, next follow-up, full communication timeline |
| **Daily routine** | Daily / weekdays / custom days / one-time tasks, optional reminder time, per-day completion, streak, 14-day history, starter routine |
| **Calendar** | Month view of interviews, calls, meetings and follow-ups |
| **Notifications** | Browser notifications + sound for meetings (configurable lead times), a daily follow-up digest and routine reminders |
| **Reports** | Weekly and monthly applications / interviews / offers, conversion funnel, routine consistency, pipeline, top sources |
| **AI Career Assistant** *(optional, free)* | Chat over your own data, recruiter-message drafts, job-description analysis against your profile, daily priorities. Works with no key; can use Groq's free tier |

## Quick start

Requirements: Node 20.9+ and a free MongoDB Atlas cluster (or any MongoDB reachable from your machine).

1. **Get your MongoDB URL.** In Atlas: *Connect → Drivers* and copy the `mongodb+srv://…` string. Put the database name in it (`…mongodb.net/jobhunt?…`). Under *Network Access*, allow your IP. The same URL opens in Compass.
2. **Configure and run:**

```bash
cp .env.example .env     # paste your MongoDB URL into DATABASE_URL
npm install
npm run db:push          # creates the collections and indexes
npm run dev              # http://127.0.0.1:3000
```

There is no login. The app is for one person on one machine.

> **Keep it on your own computer.** `dev` and `start` bind to `127.0.0.1`, so only your machine can open it. Anyone who can reach the app can read and change all of your data and spend your Groq quota. If you deploy it to a public URL, put it behind something that authenticates you (for example Cloudflare Access, a VPN or HTTP basic auth at your reverse proxy). Do not expose it as-is.

> **MongoDB notes.** Prisma uses transactions internally for some writes, which MongoDB only allows on replica sets. Atlas always is one. A standalone local `mongod` needs `--replSet` and `rs.initiate()`. Data from the earlier PostgreSQL version does not migrate; start fresh.

## AI Career Assistant (optional)

Open **AI assistant** in the sidebar. It can:

- **Answer questions about your data**: applications, pipeline, follow-ups, interviews, companies, contacts, routine, or "tell me about \<company/person\>".
- **Suggest today's priorities**, ranked.
- **Draft recruiter messages**: introduction (with a ≤300-character LinkedIn note), follow-up, thank-you, referral request, check-in. Three tones.
- **Analyze a job description** against your profile: match estimate, matched/missing skills, years required, salary vs your target, visa/sponsorship, Emiratisation wording, Arabic, notice period, red flags.

Fill in your **profile** (headline, skills, years, target roles, CV text) in the side panel to personalise drafts and matching.

### No key needed

By default (`AI_PROVIDER=local`) a **built-in rule-based assistant** answers from your database. No API, no cost, nothing leaves the app. It understands the question types above, not arbitrary free-form questions, and says so when it can't match one.

### Free LLM with Groq

1. Create a free key at <https://console.groq.com/keys> (no payment method).
2. Set in `.env`:

```bash
AI_PROVIDER=groq
AI_API_KEY=gsk_...
# AI_MODEL=openai/gpt-oss-20b   # optional, this is the default
```

- Groq's free tier is rate-limited (at the time of writing roughly 8,000 tokens per minute and 100 requests per day for the default model; limits and the list of free models change, so check your Groq console). The app keeps each request small (the data snapshot is capped at about 3,000 tokens) and, if Groq returns a limit or other error, **the built-in assistant answers instead** and the reply says why.
- A snapshot of your dashboard (applications, follow-ups, meetings, companies, contacts without emails/phones, routine, profile and CV text) is sent to Groq with each request. The page shows a note whenever Groq is active.
- Replies are rendered as plain text (no HTML injection), pasted job text is fenced and marked as untrusted in the prompt, and the assistant can only suggest; it cannot change records or send anything.
- The Groq adapter is a plain `fetch` call tested against stubbed responses, **not against the live API**. Try it with your key.

### Turning it off

Untick **Enable the optional AI Career Assistant** in Settings: the sidebar entry disappears and its endpoint refuses requests. No other feature depends on it.

### Adding another provider

Implement `AIProvider` from `src/lib/ai/types.ts` (one `generate(request, context)` method returning Markdown) and add a case in `src/lib/ai/providers/index.ts`. Prompts live in `providers/prompts.ts`.

```
src/lib/ai/
  types.ts            provider interface + request/context types
  context.ts          read-only snapshot of dashboard data
  service.ts          runs a request, falls back to built-in on provider failure
  providers/          local (default), groq, prompts (token-budgeted)
  local/              rule-based priorities, chat, recruiter drafts, job analysis
```

## How notifications work (read this)

There is no push server, by design. Reminders are delivered by the open app: every 60 seconds (and whenever the tab becomes visible) it asks `/api/reminders` what is due, then shows a toast, a browser notification and a chime, once per reminder.

- Reminders fire **while the app is open in a browser tab** (a background tab is fine; a closed browser is not).
- Enable notifications on each device under **Settings → Enable**. Permission is per browser.
- Browsers block audio until you interact with the page once; the app unlocks sound on your first click/tap.
- For alerts with the app fully closed you would need Web Push (VAPID keys + a scheduler). Intentionally left out to keep this a simple single-user app.

## Time zone

Everything is pinned to **Asia/Dubai (UTC+4, no DST)** regardless of server or browser time zone, via `src/lib/time.ts`:

- Date-only fields (applied date, follow-up, routine completion) are stored as UTC-midnight dates using the Dubai calendar day.
- Meetings and interactions are stored as UTC instants; the forms read/write Dubai wall-clock time.
- "Today", reminders, reports, streaks and the assistant all use the Dubai day boundary.

## Project layout

```
prisma/schema.prisma        data model (MongoDB)
src/lib/time.ts             all Dubai-time logic
src/lib/validation.ts       zod schemas (shared server validation)
src/lib/data/*              server-only read queries
src/lib/ai/*                optional AI module (see above)
src/actions/*               server actions (validated)
src/app/(app)/*             pages
src/app/api/reminders       polled by the notifier
src/components/*            ui kit, dialogs, charts, layout, assistant
public/sw.js                service worker (mobile notification support)
```

## Scripts

`dev` · `build` · `start` · `typecheck` · `db:push` · `db:studio`

## Notes

- No seed or mock data: the app starts empty. The routine page offers an optional starter routine.
- The repo has no automated test suite. Logic was checked with throwaway scripts and a production build, and the app has not been exercised end-to-end against a live MongoDB or the live Groq API.
