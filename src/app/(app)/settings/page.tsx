import type { Metadata } from "next";
import { NotificationPermission } from "@/components/settings/notification-settings";
import { SettingsForm } from "@/components/settings/settings-form";
import { Card, CardHeader, PageHeader } from "@/components/ui/primitives";
import { getSettings } from "@/lib/data/settings";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const settings = await getSettings();
  return (
    <>
      <PageHeader title="Settings" description="Daily goal and reminder times." />
      <div className="max-w-3xl space-y-6">
        <Card>
          <CardHeader title="Goals & notifications" description="Reminder times use Dubai time (GST, UTC+4)." />
          <div className="space-y-6 p-5">
            <NotificationPermission />
            <SettingsForm settings={settings} />
          </div>
        </Card>
      </div>
    </>
  );
}
