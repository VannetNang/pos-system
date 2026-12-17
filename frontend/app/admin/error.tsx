"use client";

import { ErrorPanel } from "@/components/shared/error-panel";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErrorPanel
      title="This admin page hit a problem"
      message="Your data was not changed by this error. Try again, or go back to the dashboard."
      digest={error.digest}
      onRetry={reset}
      homeHref="/admin"
      homeLabel="Dashboard"
    />
  );
}
