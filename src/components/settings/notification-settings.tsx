"use client";

import { Bell, BellOff, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  notificationsSupported,
  registerServiceWorker,
  requestNotificationPermission,
  showBrowserNotification,
} from "@/lib/notify";
import { playChime, unlockAudio } from "@/lib/sound";

/** Browser permission is per-device, so it lives outside the saved settings form. */
export function NotificationPermission() {
  const [perm, setPerm] = useState<NotificationPermission | "unsupported" | "loading">("loading");

  useEffect(() => {
    setPerm(notificationsSupported() ? Notification.permission : "unsupported");
  }, []);

  async function enable() {
    unlockAudio();
    await registerServiceWorker();
    const result = await requestNotificationPermission();
    setPerm(result);
    if (result === "granted") {
      toast.success("Notifications enabled on this device");
      void showBrowserNotification("Dubai Job Hunt", "Notifications are working.", "/settings", "test-enable");
    } else if (result === "denied") {
      toast.error("Blocked. Allow notifications for this site in your browser settings.");
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={
              perm === "granted" ? "rounded-lg bg-emerald-50 p-2 text-emerald-600" : "rounded-lg bg-slate-100 p-2 text-slate-500"
            }
          >
            {perm === "granted" ? <Bell className="size-4" /> : <BellOff className="size-4" />}
          </span>
          <div>
            <p className="text-sm font-medium text-slate-900">Browser notifications on this device</p>
            <p className="text-xs text-slate-500">
              {perm === "loading" && "Checking…"}
              {perm === "granted" && "Enabled. You'll be alerted while the app is open in a tab."}
              {perm === "default" && "Not enabled yet."}
              {perm === "denied" && "Blocked in browser settings. Allow notifications for this site, then reload."}
              {perm === "unsupported" && "This browser doesn't support notifications."}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          {perm === "default" && <Button onClick={enable}>Enable</Button>}
          {perm === "granted" && (
            <Button
              variant="secondary"
              onClick={() => {
                unlockAudio();
                void showBrowserNotification("Test reminder", "This is how reminders will look.", "/settings", `test-${Date.now()}`);
                toast("Test reminder", { description: "This is how reminders will look." });
              }}
            >
              Send test
            </Button>
          )}
          <Button
            variant="secondary"
            onClick={() => {
              unlockAudio();
              playChime();
            }}
          >
            <Volume2 className="size-4" /> Test sound
          </Button>
        </div>
      </div>
    </div>
  );
}
