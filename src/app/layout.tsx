import type { Metadata, Viewport } from "next";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/manrope";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Dubai Job Hunt", template: "%s · Dubai Job Hunt" },
  description: "Personal job search command center for Dubai.",
  applicationName: "Dubai Job Hunt",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0C2A31",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans">
        {children}
        <Toaster position="top-right" closeButton toastOptions={{ classNames: { toast: "!rounded-lg !border !border-slate-200 !font-sans" } }} />
      </body>
    </html>
  );
}
