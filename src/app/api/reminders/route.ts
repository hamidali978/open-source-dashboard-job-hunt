import { NextResponse } from "next/server";
import { getDueReminders } from "@/lib/data/reminders";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await getDueReminders();
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[reminders]", e);
    return NextResponse.json({ error: "Failed to load reminders" }, { status: 500 });
  }
}
