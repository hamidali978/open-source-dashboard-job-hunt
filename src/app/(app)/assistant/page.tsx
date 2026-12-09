import type { Metadata } from "next";
import { Pencil, ShieldCheck, Compass } from "lucide-react";
import Link from "next/link";
import { AssistantClient } from "@/components/assistant/assistant-client";
import { ProfileDialog } from "@/components/assistant/profile-dialog";
import { Button, buttonClass } from "@/components/ui/button";
import { Badge, Card, CardHeader, EmptyState, PageHeader, ProgressBar } from "@/components/ui/primitives";
import { getApplicationOptions } from "@/lib/data/applications";
import { getSettings } from "@/lib/data/settings";
import { getContactOptions, getChatHistory, getProfile } from "@/lib/ai/queries";
import { resolveProvider } from "@/lib/ai/providers";

export const metadata: Metadata = { title: "AI assistant" };

export default async function AssistantPage() {
  const settings = await getSettings();
  if (!settings.aiEnabled) {
    return (
      <>
        <PageHeader title="AI Career Assistant" />
        <Card>
          <EmptyState
            icon={<Compass className="size-6" />}
            title="The assistant is turned off"
            description="It's optional. Everything else in the dashboard works without it. Turn it on in Settings whenever you like."
            action={
              <Link href="/settings" className={buttonClass("primary")}>
                Open settings
              </Link>
            }
          />
        </Card>
      </>
    );
  }

  const [messages, profile, applications, contacts] = await Promise.all([
    getChatHistory(),
    getProfile(),
    getApplicationOptions(),
    getContactOptions(),
  ]);
  const { info } = resolveProvider();

  const fields = [
    profile?.fullName,
    profile?.headline,
    profile?.skills.length ? "skills" : null,
    profile?.yearsExperience,
    profile?.targetRoles,
    profile?.currentLocation,
    profile?.visaStatus,
    profile?.expectedSalary,
    profile?.resumeText,
  ];
  const filled = fields.filter((f) => f !== null && f !== undefined && f !== "").length;
  const completeness = Math.round((filled / fields.length) * 100);

  return (
    <>
      <PageHeader
        title="AI Career Assistant"
        description="Ask about your search, draft recruiter messages and compare job posts with your profile."
        actions={
          <Badge className={info.external ? "bg-amber-50 text-amber-800 ring-amber-200" : "bg-emerald-50 text-emerald-700 ring-emerald-200"}>
            {info.label}
          </Badge>
        }
      />

      {info.problem && (
        <p role="alert" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
          {info.problem}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <AssistantClient
            initialMessages={messages}
            applications={applications}
            contacts={contacts}
            providerLabel={info.label}
            external={info.external}
          />
        </div>

        <aside className="space-y-6">
          <Card>
            <CardHeader
              title="Your profile"
              description={`${completeness}% complete`}
              action={
                <ProfileDialog profile={profile}>
                  <Button size="sm" variant="secondary">
                    <Pencil className="size-3.5" /> {profile ? "Edit" : "Set up"}
                  </Button>
                </ProfileDialog>
              }
            />
            <div className="space-y-3 p-5">
              <ProgressBar value={completeness} barClassName={completeness >= 70 ? "bg-emerald-500" : "bg-brand-600"} />
              {profile?.fullName || profile?.headline ? (
                <div>
                  <p className="text-sm font-medium text-slate-900">{profile.fullName ?? "Unnamed"}</p>
                  {profile.headline && <p className="text-sm text-slate-500">{profile.headline}</p>}
                </div>
              ) : (
                <p className="text-sm text-slate-500">Add your headline, skills and CV text so drafts and job matches are personalised.</p>
              )}
              {profile && profile.skills.length > 0 && (
                <ul className="flex flex-wrap gap-1.5">
                  {profile.skills.slice(0, 14).map((s) => (
                    <li key={s} className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                      {s}
                    </li>
                  ))}
                  {profile.skills.length > 14 && <li className="px-1 text-xs text-slate-400">+{profile.skills.length - 14}</li>}
                </ul>
              )}
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-start gap-3">
              <span className="rounded-lg bg-emerald-50 p-2 text-emerald-600">
                <ShieldCheck className="size-4" />
              </span>
              <div className="text-sm">
                <p className="font-medium text-slate-900">{info.external ? "Data is sent to your AI provider" : "Private by default"}</p>
                <p className="mt-1 text-slate-500">
                  {info.external
                    ? "Each request includes a compact snapshot of your applications, follow-ups, meetings, companies, contacts (no emails or phone numbers) and profile. If the provider fails, the built-in assistant answers instead."
                    : "The built-in assistant runs inside this app using your dashboard data. No API key, no external calls. Connect an LLM later via environment variables (see README)."}
                </p>
              </div>
            </div>
          </Card>
        </aside>
      </div>
    </>
  );
}
