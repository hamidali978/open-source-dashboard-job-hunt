"use client";

import { Loader2, Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { inputClass } from "./field";
import { cn } from "@/lib/utils";

export type FilterDef = {
  name: string;
  label: string;
  options: { value: string; label: string }[];
};

/** URL-driven search + filters. The server page reads the params, so results are shareable and paginated server-side. */
export function FilterBar({
  placeholder,
  filters = [],
  toggles = [],
}: {
  placeholder: string;
  filters?: FilterDef[];
  toggles?: { name: string; label: string }[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(params.get("q") ?? "");
  const first = useRef(true);

  function push(next: URLSearchParams) {
    next.delete("page");
    const qs = next.toString();
    start(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  function set(name: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(name, value);
    else next.delete(name);
    push(next);
  }

  // Debounced search.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => {
      if ((params.get("q") ?? "") !== q.trim()) set("q", q.trim());
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const active = [...params.keys()].some((k) => k !== "page" && k !== "sort");

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <div className="relative min-w-[200px] flex-1 sm:max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={placeholder}
          aria-label="Search"
          className={cn(inputClass, "pl-9")}
        />
      </div>

      {filters.map((f) => (
        <select
          key={f.name}
          aria-label={f.label}
          value={params.get(f.name) ?? ""}
          onChange={(e) => set(f.name, e.target.value)}
          className={cn(inputClass.replace("w-full", "w-auto"), "pr-8")}
        >
          <option value="">{f.label}</option>
          {f.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ))}

      {toggles.map((t) => {
        const on = params.get(t.name) === "1";
        return (
          <button
            key={t.name}
            type="button"
            aria-pressed={on}
            onClick={() => set(t.name, on ? "" : "1")}
            className={cn(
              "h-10 rounded-lg border px-3 text-sm font-medium transition-colors",
              on
                ? "border-amber-300 bg-amber-50 text-amber-800"
                : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50",
            )}
          >
            {t.label}
          </button>
        );
      })}

      {pending && <Loader2 className="size-4 animate-spin text-slate-400" aria-label="Loading" />}
      {active && !pending && (
        <button
          type="button"
          onClick={() => {
            setQ("");
            const keep = new URLSearchParams();
            const sort = params.get("sort");
            if (sort) keep.set("sort", sort);
            push(keep);
          }}
          className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"
        >
          <X className="size-3.5" /> Clear
        </button>
      )}
    </div>
  );
}
