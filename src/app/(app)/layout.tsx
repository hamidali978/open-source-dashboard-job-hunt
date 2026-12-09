import { AppShell } from "@/components/layout/app-shell";
import { Notifier } from "@/components/layout/notifier";
import { getSettings } from "@/lib/data/settings";
import { fmtDate, ymd } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { aiEnabled } = await getSettings();
  return (
    <AppShell today={fmtDate(ymd())} aiEnabled={aiEnabled}>
      {children}
      <Notifier />
    </AppShell>
  );
}
