import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { PAGE_SIZE } from "@/lib/constants";
import { buildQuery, cn } from "@/lib/utils";

type SP = Record<string, string | string[] | undefined>;

export function Pagination({
  page,
  pageCount,
  total,
  searchParams,
}: {
  page: number;
  pageCount: number;
  total: number;
  searchParams: SP;
}) {
  if (total === 0) return null;
  const from = (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, total);
  const link = (p: number) => buildQuery(searchParams, { page: p === 1 ? undefined : p });
  const btn = "inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50";
  const off = "pointer-events-none opacity-40";

  return (
    <nav aria-label="Pagination" className="mt-4 flex items-center justify-between gap-3 text-sm text-slate-500">
      <p>
        {from}–{to} of {total}
      </p>
      <div className="flex gap-2">
        <Link href={link(page - 1)} aria-disabled={page <= 1} tabIndex={page <= 1 ? -1 : undefined} className={cn(btn, page <= 1 && off)}>
          <ChevronLeft className="size-4" /> Prev
        </Link>
        <Link
          href={link(page + 1)}
          aria-disabled={page >= pageCount}
          tabIndex={page >= pageCount ? -1 : undefined}
          className={cn(btn, page >= pageCount && off)}
        >
          Next <ChevronRight className="size-4" />
        </Link>
      </div>
    </nav>
  );
}
