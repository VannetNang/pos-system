"use client";

import "./globals.css";

/** Last resort: the root layout itself crashed, so this renders its own <html>. */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en" className="light">
      <body className="flex min-h-svh items-center justify-center bg-slate-100 p-4 font-sans text-slate-900">
        <div role="alert" className="w-full max-w-md space-y-4 rounded-2xl border-2 border-slate-200 bg-white p-8 text-center shadow-lg">
          <h1 className="text-xl font-bold">The app hit a problem</h1>
          <p className="text-sm text-slate-600">Reload the page. If it keeps happening, tell your administrator.</p>
          {error.digest ? <p className="font-mono text-xs text-slate-500">Reference: {error.digest}</p> : null}
          <button
            type="button"
            onClick={reset}
            className="h-12 rounded-md bg-slate-900 px-6 font-semibold text-white hover:bg-slate-800"
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
