"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { toast } from "sonner";
import { registerServiceWorker, showBrowserNotification } from "@/lib/notify";
import { playChime, unlockAudio } from "@/lib/sound";

type Reminder = { key: string; kind: "meeting" | "followup" | "routine"; title: string; body: string; href: string };
type Payload = { items: Reminder[]; notificationsEnabled: boolean; soundEnabled: boolean };

const SEEN_KEY = "djh:seen-reminders";
const POLL_MS = 60_000;
const KEEP_MS = 3 * 86_400_000;

function loadSeen(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) ?? "{}") as Record<string, number>;
  } catch {
    return {};
  }
}

function saveSeen(seen: Record<string, number>): void {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(seen));
  } catch {
    /* storage unavailable */
  }
}

/** Polls /api/reminders while the app is open and fires toast + browser notification + chime once per reminder. */
export function Notifier() {
  const router = useRouter();

  useEffect(() => {
    let stopped = false;
    void registerServiceWorker();

    const unlock = () => unlockAudio();
    window.addEventListener("pointerdown", unlock, { once: true });

    async function poll() {
      if (stopped) return;
      try {
        const res = await fetch("/api/reminders", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as Payload;

        const now = Date.now();
        const seen = loadSeen();
        for (const k of Object.keys(seen)) if (now - (seen[k] ?? 0) > KEEP_MS) delete seen[k];

        let fired = false;
        for (const item of data.items) {
          if (seen[item.key]) continue;
          seen[item.key] = now;
          fired = true;
          toast(item.title, {
            description: item.body,
            duration: 12_000,
            action: { label: "Open", onClick: () => router.push(item.href) },
          });
          if (data.notificationsEnabled) void showBrowserNotification(item.title, item.body, item.href, item.key);
        }
        if (fired && data.soundEnabled) playChime();
        saveSeen(seen);
      } catch {
        /* offline: try again next tick */
      }
    }

    void poll();
    const id = setInterval(poll, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void poll();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      stopped = true;
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pointerdown", unlock);
    };
  }, [router]);

  return null;
}
