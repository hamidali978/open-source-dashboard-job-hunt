"use client";

import { Menu, Plus, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { QuickAdd, openQuickAdd } from "@/components/quick-add/quick-add";
import { cn } from "@/lib/utils";
import { NAV, isActive } from "./nav";

function QuickAddButton({ className }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={() => openQuickAdd("job")}
      className={cn(
        "flex items-center justify-between rounded-lg bg-amber-500 px-3 py-2.5 text-sm font-semibold text-night-950 transition-colors hover:bg-amber-400",
        className,
      )}
    >
      <span className="flex items-center gap-2">
        <Plus className="size-4" /> Quick add
      </span>
      <kbd className="rounded bg-night-950/15 px-1.5 py-0.5 text-xs font-medium">N</kbd>
    </button>
  );
}

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-3 px-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icon.svg" alt="" className="size-9 rounded-[9px]" />
      <span className="leading-tight">
        <span className="block font-display text-[17px] font-semibold text-white">Dubai Job Hunt</span>
        <span className="block text-xs text-brand-200/70">Your search, day by day</span>
      </span>
    </Link>
  );
}

/** Quiet skyline along the foot of the sidebar. Decorative. */
function Skyline() {
  return (
    <svg viewBox="0 0 256 64" aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 w-full text-night-800">
      <path
        fill="currentColor"
        d="M0 64V48h14v-8h10v8h8V30h6v18h10V18l4-14 4 14v30h10V36h12v12h9V40h10v8h14V32h12v16h10V38h10v10h12V44h10v20Z"
      />
    </svg>
  );
}

function NavList({ onNavigate, aiEnabled }: { onNavigate?: () => void; aiEnabled: boolean }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="space-y-0.5">
      {NAV.filter((n) => n.optional !== "ai" || aiEnabled).map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active ? "bg-night-800 text-white" : "text-slate-300/80 hover:bg-night-800/60 hover:text-white",
            )}
          >
            {active && <span aria-hidden className="absolute inset-y-1.5 left-0 w-[3px] rounded-full bg-amber-500" />}
            <Icon className={cn("size-4 shrink-0", active && "text-amber-300")} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function AppShell({ children, today, aiEnabled = false }: { children: ReactNode; today: string; aiEnabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const current = NAV.find((n) => isActive(pathname, n.href))?.label ?? "Dubai Job Hunt";

  return (
    <div className="min-h-dvh lg:pl-64">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col overflow-hidden bg-night-900 px-3 py-5 lg:flex">
        <Brand />
        <QuickAddButton className="mx-1 mt-6" />
        <div className="mt-6 flex-1 overflow-y-auto">
          <NavList aiEnabled={aiEnabled} />
        </div>
        <div className="relative z-10 px-3 pb-1 text-xs text-slate-400">Dubai · {today}</div>
        <Skyline />
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur lg:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          className="-ml-1 rounded-lg p-2 text-slate-600 hover:bg-slate-100"
        >
          <Menu className="size-5" />
        </button>
        <span className="font-display text-base font-semibold text-night-900">{current}</span>
        <button
          type="button"
          onClick={() => openQuickAdd("job")}
          aria-label="Quick add"
          className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-600 px-3 text-sm font-medium text-white hover:bg-brand-700"
        >
          <Plus className="size-4" /> Add
        </button>
      </header>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-night-950/60 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 max-w-[85%] flex-col bg-night-900 px-3 py-5 pb-safe">
            <div className="flex items-center justify-between">
              <Brand />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="rounded-lg p-2 text-slate-400 hover:bg-white/10"
              >
                <X className="size-5" />
              </button>
            </div>
            <div className="mt-8 flex-1 overflow-y-auto">
              <NavList onNavigate={() => setOpen(false)} aiEnabled={aiEnabled} />
            </div>
            <div className="px-3 pb-1 text-xs text-slate-400">Dubai · {today}</div>
          </aside>
        </div>
      )}

      <QuickAdd />
      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
    </div>
  );
}
