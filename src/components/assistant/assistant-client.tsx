"use client";

import { Briefcase, FileSearch, Loader2, MessageSquare, Send, Compass, Trash2, UserRound } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { clearAssistantChat } from "@/actions/assistant";
import { Button } from "@/components/ui/button";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Card } from "@/components/ui/primitives";
import { RECRUITER_KINDS, RECRUITER_KIND_LABEL, TONES, TONE_LABEL, type AssistantMsg } from "@/lib/ai/types";
import { fmtDateTime } from "@/lib/time";
import { cn } from "@/lib/utils";
import { CopyButton, MessageContent } from "./message-content";
import { useAssistant } from "./use-assistant";

type Option = { id: string; label: string };
type Tab = "ask" | "recruiter" | "job";

const QUICK: { label: string; task: "priorities" | "chat"; message?: string }[] = [
  { label: "What should I focus on today?", task: "priorities" },
  { label: "Overdue follow-ups", task: "chat", message: "Which follow-ups are overdue?" },
  { label: "Upcoming interviews", task: "chat", message: "What interviews do I have coming up?" },
  { label: "Pipeline summary", task: "chat", message: "Summarise my pipeline" },
  { label: "Routine check", task: "chat", message: "How is my routine going?" },
];

function chatForm(message: string): FormData {
  const fd = new FormData();
  fd.set("task", "chat");
  fd.set("message", message);
  return fd;
}

function Bubble({ m }: { m: AssistantMsg }) {
  if (m.role === "USER") {
    return (
      <div className="flex justify-end gap-2">
        <div className="max-w-[85%] rounded-xl rounded-tr-sm bg-night-900 px-4 py-2.5 text-sm text-white">
          <p className="whitespace-pre-line break-words">{m.content}</p>
        </div>
        <span className="mt-1 hidden size-7 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-500 sm:flex">
          <UserRound className="size-4" />
        </span>
      </div>
    );
  }
  return (
    <div className="flex gap-2">
      <span className="mt-1 hidden size-7 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700 sm:flex">
        <Compass className="size-4" />
      </span>
      <div className="min-w-0 max-w-full flex-1 rounded-2xl rounded-tl-md border border-slate-200 bg-white px-4 py-3 shadow-card sm:max-w-[92%] sm:flex-none">
        <MessageContent content={m.content} />
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-400">
          <span className="min-w-0">
            {m.provider && m.provider !== "local" ? "AI provider" : "Built-in assistant"} · {fmtDateTime(new Date(m.createdAt))} Dubai
          </span>
          <CopyButton text={m.content} label="Copy all" />
        </div>
      </div>
    </div>
  );
}

function TabButton({ active, onClick, icon, children }: { active: boolean; onClick: () => void; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
        active ? "bg-night-900 text-white" : "text-slate-600 hover:bg-slate-100",
      )}
    >
      {icon}
      {children}
    </button>
  );
}

export function AssistantClient({
  initialMessages,
  applications,
  contacts,
  providerLabel,
  external,
}: {
  initialMessages: AssistantMsg[];
  applications: Option[];
  contacts: Option[];
  providerLabel: string;
  external: boolean;
}) {
  const { messages, setMessages, pending, send } = useAssistant(initialMessages);
  const [tab, setTab] = useState<Tab>("ask");
  const [draft, setDraft] = useState("");
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, pending]);

  async function submitChat(e?: FormEvent) {
    e?.preventDefault();
    const text = draft.trim();
    if (!text || pending) return;
    setDraft("");
    const ok = await send(chatForm(text), text);
    if (!ok) setDraft(text); // keep the text so it isn't lost on failure
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void submitChat();
    }
  }

  async function onRecruiter(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    fd.set("task", "recruiter_message");
    const kind = String(fd.get("kind")) as (typeof RECRUITER_KINDS)[number];
    if (await send(fd, `Draft: ${RECRUITER_KIND_LABEL[kind]?.toLowerCase() ?? "message"}`)) form.reset();
  }

  async function onJob(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    fd.set("task", "analyze_job");
    const title = String(fd.get("title") ?? "").trim();
    if (await send(fd, `Analyze job description${title ? `: ${title}` : ""}`)) form.reset();
  }

  return (
    <Card className="flex flex-col overflow-hidden">
      {/* Thread */}
      <div ref={listRef} className="max-h-[58dvh] min-h-[320px] flex-1 space-y-4 overflow-y-auto bg-slate-50/60 p-4 sm:p-5" aria-live="polite">
        {messages.length === 0 && !pending ? (
          <div className="flex h-full min-h-[280px] flex-col items-center justify-center text-center">
            <div className="mb-3 rounded-full bg-brand-50 p-3 text-brand-600">
              <Compass className="size-6" />
            </div>
            <h3 className="text-sm font-semibold text-slate-900">Your career assistant</h3>
            <p className="mt-1 max-w-md text-sm text-slate-500">
              Ask about your applications, follow-ups, interviews and routine, draft recruiter messages, or compare a job post with your profile.
            </p>
            <p className="mt-3 max-w-md text-xs text-slate-400">
              {external ? `Connected to ${providerLabel}. A snapshot of your dashboard data is sent with each request.` : "Running on the built-in assistant. Nothing leaves this app."}
            </p>
          </div>
        ) : (
          messages.map((m) => <Bubble key={m.id} m={m} />)
        )}
        {pending && (
          <div className="flex items-center gap-2 text-sm text-slate-500" role="status">
            <Loader2 className="size-4 animate-spin" /> Thinking…
          </div>
        )}
      </div>

      {/* Composer */}
      <div className="border-t border-slate-200 bg-white p-3 sm:p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div role="tablist" aria-label="Assistant tools" className="flex min-w-0 gap-1 overflow-x-auto">
            <TabButton active={tab === "ask"} onClick={() => setTab("ask")} icon={<MessageSquare className="size-4" />}>
              Ask
            </TabButton>
            <TabButton active={tab === "recruiter"} onClick={() => setTab("recruiter")} icon={<Send className="size-4" />}>
              <span className="sm:hidden">Draft</span>
              <span className="hidden sm:inline">Recruiter message</span>
            </TabButton>
            <TabButton active={tab === "job"} onClick={() => setTab("job")} icon={<FileSearch className="size-4" />}>
              <span className="sm:hidden">Analyze</span>
              <span className="hidden sm:inline">Analyze job</span>
            </TabButton>
          </div>
          {messages.length > 0 && (
            <ConfirmDelete
              name="chat history"
              description="Your dashboard data is not affected."
              success="Chat cleared"
              onConfirm={clearAssistantChat}
              afterDelete={() => setMessages([])}
              trigger={
                <Button variant="ghost" size="sm" className="shrink-0 text-slate-500" aria-label="Clear chat">
                  <Trash2 className="size-3.5" /> <span className="hidden sm:inline">Clear chat</span>
                </Button>
              }
            />
          )}
        </div>

        {tab === "ask" && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {QUICK.map((q) => (
                <button
                  key={q.label}
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    if (q.task === "priorities") {
                      const fd = new FormData();
                      fd.set("task", "priorities");
                      void send(fd, q.label);
                    } else void send(chatForm(q.message!), q.message!);
                  }}
                  className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-50"
                >
                  {q.label}
                </button>
              ))}
            </div>
            <form onSubmit={submitChat} className="flex items-end gap-2">
              <Textarea
                aria-label="Ask the assistant"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={onKeyDown}
                rows={2}
                maxLength={2000}
                placeholder="Ask about your applications, follow-ups, interviews, a company…"
                className="min-h-[44px] flex-1"
              />
              <Button type="submit" loading={pending} disabled={!draft.trim()} aria-label="Send">
                <Send className="size-4" />
              </Button>
            </form>
          </div>
        )}

        {tab === "recruiter" && (
          <form onSubmit={onRecruiter} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Message type">
                <Select name="kind" defaultValue="FOLLOW_UP">
                  {RECRUITER_KINDS.map((k) => (
                    <option key={k} value={k}>
                      {RECRUITER_KIND_LABEL[k]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Tone">
                <Select name="tone" defaultValue="PROFESSIONAL">
                  {TONES.map((t) => (
                    <option key={t} value={t}>
                      {TONE_LABEL[t]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Application (optional)" hint="Fills in company, role and applied date">
                <Select name="applicationId" defaultValue="">
                  <option value="">None</option>
                  {applications.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Contact (optional)" hint="Uses their name and your last conversation">
                <Select name="contactId" defaultValue="">
                  <option value="">None</option>
                  {contacts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <Field label="Recipient name (optional)">
              <Input name="recipientName" maxLength={120} placeholder="Sara Khan" />
            </Field>
            <Field label="Anything to include? (optional)">
              <Textarea name="notes" rows={2} maxLength={1000} placeholder="e.g. mention my Power BI dashboards project; I can start in 30 days" />
            </Field>
            <div className="flex justify-end">
              <Button type="submit" loading={pending}>
                <Briefcase className="size-4" /> Draft message
              </Button>
            </div>
          </form>
        )}

        {tab === "job" && (
          <form onSubmit={onJob} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Job title (optional)">
                <Input name="title" maxLength={160} />
              </Field>
              <Field label="Company (optional)">
                <Input name="company" maxLength={120} />
              </Field>
            </div>
            <Field label="Job description *" hint="Paste the full posting. It's compared with your profile and CV text.">
              <Textarea name="jobText" rows={7} required minLength={60} maxLength={15000} placeholder="Paste the job description here…" />
            </Field>
            <div className="flex justify-end">
              <Button type="submit" loading={pending}>
                <FileSearch className="size-4" /> Analyze
              </Button>
            </div>
          </form>
        )}
      </div>
    </Card>
  );
}
