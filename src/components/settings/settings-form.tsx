"use client";

import { updateSettings } from "@/actions/settings";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input } from "@/components/ui/field";
import { REMINDER_OPTIONS, reminderLabel } from "@/lib/constants";
import { useActionForm } from "@/hooks/use-action-form";
import type { PublicSettings } from "@/lib/data/settings";

export function SettingsForm({ settings }: { settings: PublicSettings }) {
  const { pending, onSubmit, error } = useActionForm(updateSettings, { success: "Settings saved" });
  // Keep any custom saved offsets visible even if not in the preset list.
  const offsets = [...new Set([...REMINDER_OPTIONS, ...settings.meetingReminderMinutes])].sort((a, b) => a - b);

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Daily application goal" error={error("dailyApplicationGoal")} hint="Used by the dashboard and weekly report">
          <Input
            name="dailyApplicationGoal"
            type="number"
            min={1}
            max={100}
            defaultValue={settings.dailyApplicationGoal}
            error={error("dailyApplicationGoal")}
          />
        </Field>
        <Field label="Daily follow-up reminder (Dubai time)" error={error("followUpReminderTime")} hint="One digest once per day after this time">
          <Input name="followUpReminderTime" type="time" defaultValue={settings.followUpReminderTime} required error={error("followUpReminderTime")} />
        </Field>
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-slate-700">Remind me before meetings</legend>
        <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
          {offsets.map((m) => (
            <Checkbox
              key={m}
              name="meetingReminderMinutes"
              value={m}
              label={reminderLabel(m)}
              defaultChecked={settings.meetingReminderMinutes.includes(m)}
            />
          ))}
        </div>
        <p className="mt-2 text-xs text-slate-500">You&apos;ll also get an alert when a meeting starts.</p>
      </fieldset>

      <div className="space-y-2">
        <Checkbox name="notificationsEnabled" label="Show browser notifications" defaultChecked={settings.notificationsEnabled} />
        <br />
        <Checkbox name="soundEnabled" label="Play a sound with reminders" defaultChecked={settings.soundEnabled} />
        <br />
        <Checkbox name="aiEnabled" label="Enable the optional AI Career Assistant" defaultChecked={settings.aiEnabled} />
      </div>

      <div className="flex justify-end">
        <Button type="submit" loading={pending}>
          Save settings
        </Button>
      </div>
    </form>
  );
}
