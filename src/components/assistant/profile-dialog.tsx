"use client";

import { useState, type ReactNode } from "react";
import { saveProfile } from "@/actions/assistant";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useActionForm } from "@/hooks/use-action-form";
import type { ProfileRow } from "@/lib/ai/queries";

function ProfileForm({ profile, onDone }: { profile: ProfileRow | null; onDone: () => void }) {
  const { pending, onSubmit, error } = useActionForm(saveProfile, { success: "Profile saved", onSuccess: onDone });
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" error={error("fullName")}>
          <Input name="fullName" defaultValue={profile?.fullName ?? ""} maxLength={120} autoFocus />
        </Field>
        <Field label="Headline" error={error("headline")} hint="e.g. Senior Accountant, ACCA">
          <Input name="headline" defaultValue={profile?.headline ?? ""} maxLength={160} />
        </Field>
        <Field label="Years of experience" error={error("yearsExperience")}>
          <Input name="yearsExperience" type="number" min={0} max={60} defaultValue={profile?.yearsExperience ?? ""} error={error("yearsExperience")} />
        </Field>
        <Field label="Current location">
          <Input name="currentLocation" defaultValue={profile?.currentLocation ?? ""} maxLength={120} placeholder="Dubai, UAE" />
        </Field>
        <Field label="Target roles" className="sm:col-span-2" hint="Comma-separated. The first one is used in intro messages.">
          <Input name="targetRoles" defaultValue={profile?.targetRoles ?? ""} maxLength={300} placeholder="Finance Manager, Senior FP&A Analyst" />
        </Field>
        <Field label="Visa status">
          <Input name="visaStatus" defaultValue={profile?.visaStatus ?? ""} maxLength={120} placeholder="Employment visa (transferable)" />
        </Field>
        <Field label="Expected salary">
          <Input name="expectedSalary" defaultValue={profile?.expectedSalary ?? ""} maxLength={120} placeholder="AED 28,000 / month" />
        </Field>
      </div>
      <Field label="Skills" error={error("skills")} hint="Comma or line separated. Used to score job descriptions.">
        <Textarea name="skills" rows={3} defaultValue={profile?.skills.join(", ") ?? ""} placeholder="IFRS, Financial modelling, Power BI, SAP" />
      </Field>
      <Field label="Short summary" error={error("summary")}>
        <Textarea name="summary" rows={3} defaultValue={profile?.summary ?? ""} maxLength={1500} />
      </Field>
      <Field label="CV text" error={error("resumeText")} hint="Paste your CV as plain text for better job matching. With an external AI provider, up to 4,000 characters are sent with requests.">
        <Textarea name="resumeText" rows={8} defaultValue={profile?.resumeText ?? ""} maxLength={20000} />
      </Field>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={pending}>
          Save profile
        </Button>
      </div>
    </form>
  );
}

export function ProfileDialog({ profile, children }: { profile: ProfileRow | null; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <span className="contents" onClick={() => setOpen(true)}>
        {children}
      </span>
      <Modal open={open} onClose={() => setOpen(false)} title="Your career profile" description="Used only by the AI Career Assistant." size="lg">
        <ProfileForm profile={profile} onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}
