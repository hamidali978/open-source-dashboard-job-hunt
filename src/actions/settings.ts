"use server";

import { prisma } from "@/lib/db";
import { safeAction, failFromZod, refresh, type ActionResult } from "@/lib/action";
import { SINGLETON_ID } from "@/lib/constants";
import { formToObject, settingsSchema } from "@/lib/validation";

export async function updateSettings(fd: FormData): Promise<ActionResult> {
  return safeAction(async () => {
    const parsed = settingsSchema.safeParse(formToObject(fd, ["meetingReminderMinutes"]));
    if (!parsed.success) return failFromZod(parsed.error);
    const v = parsed.data;
    const data = {
      dailyApplicationGoal: v.dailyApplicationGoal,
      meetingReminderMinutes: [...new Set(v.meetingReminderMinutes)].sort((a, b) => b - a),
      followUpReminderTime: v.followUpReminderTime,
      notificationsEnabled: v.notificationsEnabled,
      soundEnabled: v.soundEnabled,
      aiEnabled: v.aiEnabled,
    };
    await prisma.settings.upsert({ where: { id: SINGLETON_ID }, update: data, create: { id: SINGLETON_ID, ...data } });
    refresh();
    return { ok: true };
  });
}
