"use client";

import { AlertTriangle } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/primitives";

export default function ErrorBoundary({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Card className="mx-auto mt-10 max-w-md p-8 text-center">
      <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
        <AlertTriangle className="size-6" />
      </div>
      <h2 className="text-base font-semibold text-slate-900">Something went wrong</h2>
      <p className="mt-1 text-sm text-slate-500">
        We couldn&apos;t load this page. Check that the database is reachable, then try again.
      </p>
      {error.digest && <p className="mt-2 font-mono text-xs text-slate-400">ref: {error.digest}</p>}
      <Button className="mt-5" onClick={reset}>
        Try again
      </Button>
    </Card>
  );
}
