"use client";

import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ErrorPanelProps {
  title?: string;
  message?: string;
  /** Next.js error digest: lets you find the matching server log line. */
  digest?: string;
  onRetry?: () => void;
  homeHref?: string;
  homeLabel?: string;
}

/** Daylight, high-contrast error card used by every error boundary. */
export function ErrorPanel({
  title = "Something went wrong",
  message = "The page could not be shown. Try again; if it keeps happening, tell your administrator.",
  digest,
  onRetry,
  homeHref = "/",
  homeLabel = "Go home",
}: ErrorPanelProps) {
  return (
    <div className="flex min-h-[60svh] items-center justify-center p-4">
      <div
        role="alert"
        className="w-full max-w-md space-y-4 rounded-2xl border-2 border-slate-200 bg-white p-8 text-center shadow-lg"
      >
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-red-100 text-red-700">
          <AlertTriangle className="size-8" aria-hidden />
        </div>
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-slate-900">{title}</h1>
          <p className="text-sm text-slate-600">{message}</p>
          {digest ? <p className="pt-1 font-mono text-xs text-slate-500">Reference: {digest}</p> : null}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          {onRetry ? (
            <Button type="button" onClick={onRetry} className="h-12 bg-slate-900 px-6 font-semibold text-white hover:bg-slate-800">
              <RotateCcw className="size-4" aria-hidden /> Try again
            </Button>
          ) : null}
          <Button asChild variant="outline" className="h-12 border-2 border-slate-300 px-6 font-semibold">
            <Link href={homeHref}>
              <Home className="size-4" aria-hidden /> {homeLabel}
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
