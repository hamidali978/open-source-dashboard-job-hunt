import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cn("rounded-xl border border-slate-200 bg-white shadow-card", className)}>{children}</section>;
}

export function CardHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
      <div className="min-w-0">
        <h2 className="truncate text-sm font-semibold text-slate-900">{title}</h2>
        {description && <p className="mt-0.5 truncate text-xs text-slate-500">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-[1.75rem] font-semibold leading-tight tracking-tight text-night-900">{title}</h1>
        {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Badge({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {icon && <div className="mb-3 rounded-full bg-brand-50 p-3 text-brand-600">{icon}</div>}
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-slate-200/70", className)} aria-hidden />;
}

export function ProgressBar({
  value,
  className,
  barClassName,
}: {
  value: number;
  className?: string;
  barClassName?: string;
}) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-valuenow={v}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn("h-2 overflow-hidden rounded-full bg-slate-100", className)}
    >
      <div className={cn("h-full rounded-full bg-brand-600 transition-all duration-500", barClassName)} style={{ width: `${v}%` }} />
    </div>
  );
}

export function ProgressRing({ value, size = 96, label }: { value: number; size?: number; label?: string }) {
  const v = Math.max(0, Math.min(100, value));
  const stroke = 9;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${label ?? "Progress"} ${v}%`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-slate-100" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * v) / 100}
          className="stroke-brand-600 transition-all duration-700"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-xl font-semibold tabular-nums text-night-900">{v}%</span>
        {label && <span className="text-[11px] text-slate-500">{label}</span>}
      </div>
    </div>
  );
}

const STAT_ACCENT = {
  slate: "border-l-slate-300",
  indigo: "border-l-brand-500",
  amber: "border-l-amber-500",
  emerald: "border-l-emerald-500",
  rose: "border-l-rose-500",
  sky: "border-l-sky-500",
} as const;

/** A figure with a short label. The coloured left edge carries the category; no icon chips. */
export function StatCard({
  label,
  value,
  sub,
  icon,
  tone = "slate",
}: {
  label: string;
  value: ReactNode;
  sub?: string;
  icon?: ReactNode;
  tone?: keyof typeof STAT_ACCENT;
}) {
  return (
    <Card className={cn("border-l-[3px] p-4", STAT_ACCENT[tone])}>
      <p className="flex items-center gap-1.5 text-sm text-slate-600">
        {icon && <span className="text-slate-400">{icon}</span>}
        {label}
      </p>
      <p className="mt-1.5 font-display text-[2rem] font-semibold leading-none tabular-nums text-night-900">{value}</p>
      {sub && <p className="mt-2 text-xs text-slate-500">{sub}</p>}
    </Card>
  );
}

/**
 * The daily-goal gauge: a sun crossing the sky over the skyline as applications are logged.
 * Purely visual; the numbers are real text underneath.
 */
export function SunGauge({ done, target }: { done: number; target: number }) {
  const p = target > 0 ? Math.max(0, Math.min(1, done / target)) : 0;
  const R = 78;
  const cx = 100;
  const cy = 96;
  const x = cx - R * Math.cos(Math.PI * p);
  const y = cy - R * Math.sin(Math.PI * p);
  const reached = p >= 1;
  return (
    <div className="w-full max-w-[260px]" role="img" aria-label={`${done} of ${target} applications today`}>
      <svg viewBox="0 0 200 132" className="w-full">
        <path d={`M ${cx - R} ${cy} A ${R} ${R} 0 0 1 ${cx + R} ${cy}`} fill="none" strokeWidth="2" strokeDasharray="2 5" strokeLinecap="round" className="stroke-slate-300" />
        {p > 0 && (
          <path d={`M ${cx - R} ${cy} A ${R} ${R} 0 0 1 ${x} ${y}`} fill="none" strokeWidth="3" strokeLinecap="round" className="stroke-amber-500" />
        )}
        <circle cx={x} cy={y} r={reached ? 15 : 12} className="fill-amber-200" opacity="0.7" />
        <circle cx={x} cy={y} r="8" className="fill-amber-500" />
        {/* skyline */}
        <path
          d="M10 96V88h10v-6h8v6h6V74h5v14h8V62l3-10 3 10v26h8v-12h9v12h7v-8h8v8h12v-16h10v16h8V80h8v8h10v8Z"
          className="fill-brand-700"
          opacity="0.9"
        />
        <rect x="10" y="96" width="180" height="2" className="fill-night-900" />
        <text x="100" y="124" textAnchor="middle" className="fill-night-900 font-display text-[18px] font-semibold">
          {done} <tspan className="fill-slate-400 text-[13px] font-normal">of {target}</tspan>
        </text>
      </svg>
    </div>
  );
}
