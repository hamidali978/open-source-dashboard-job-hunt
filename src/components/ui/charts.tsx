import { cn } from "@/lib/utils";

export type BarSeries = { name: string; className: string };

/** Dependency-free grouped bar chart. `data[i].values[j]` belongs to `series[j]`. */
export function BarChart({
  data,
  series,
  height = 176,
  suffix = "",
  max,
}: {
  data: { label: string; values: number[] }[];
  series: BarSeries[];
  height?: number;
  suffix?: string;
  max?: number;
}) {
  const top = max ?? Math.max(1, ...data.flatMap((d) => d.values));
  const summary = data.map((d) => `${d.label}: ${d.values.map((v, i) => `${series[i]?.name} ${v}${suffix}`).join(", ")}`).join("; ");

  return (
    <figure>
      <div role="img" aria-label={summary} className="flex items-end gap-1.5 sm:gap-2" style={{ height }}>
        {data.map((d) => (
          <div key={d.label} className="flex h-full min-w-0 flex-1 flex-col justify-end">
            <div className="flex flex-1 items-end justify-center gap-0.5">
              {d.values.map((v, i) => (
                <div
                  key={i}
                  title={`${d.label} — ${series[i]?.name}: ${v}${suffix}`}
                  className="group relative flex h-full flex-1 items-end"
                >
                  <div
                    className={cn("w-full rounded-t-md transition-all duration-500", series[i]?.className)}
                    style={{ height: `${v > 0 ? Math.max(4, (v / top) * 100) : 0}%` }}
                  />
                  {v > 0 && (
                    <span className="absolute -top-4 left-1/2 -translate-x-1/2 text-[10px] font-medium tabular-nums text-slate-500">
                      {v}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-1.5 sm:gap-2" aria-hidden>
        {data.map((d) => (
          <span key={d.label} className="min-w-0 flex-1 truncate text-center text-[10px] text-slate-400 sm:text-xs">
            {d.label}
          </span>
        ))}
      </div>
      {series.length > 1 && (
        <figcaption className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
          {series.map((s) => (
            <span key={s.name} className="inline-flex items-center gap-1.5">
              <span className={cn("size-2.5 rounded-sm", s.className)} /> {s.name}
            </span>
          ))}
        </figcaption>
      )}
    </figure>
  );
}

/** Horizontal labelled bars (funnels, distributions). */
export function HBars({
  rows,
  empty = "No data yet.",
}: {
  rows: { label: string; value: number; barClassName?: string; note?: string }[];
  empty?: string;
}) {
  const top = Math.max(1, ...rows.map((r) => r.value));
  if (rows.length === 0) return <p className="py-6 text-center text-sm text-slate-400">{empty}</p>;
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
            <span className="truncate text-slate-700">{r.label}</span>
            <span className="shrink-0 tabular-nums text-slate-500">
              <span className="font-medium text-slate-900">{r.value}</span>
              {r.note && <span className="ml-1.5 text-xs">{r.note}</span>}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className={cn("h-full rounded-full transition-all duration-500", r.barClassName ?? "bg-brand-600")}
              style={{ width: `${(r.value / top) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
