"use client";

import { ErrorPanel } from "@/components/shared/error-panel";

export default function PosError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErrorPanel
      title="The register hit a problem"
      message="Your cart is safe. Try again, or go back to the register."
      digest={error.digest}
      onRetry={reset}
      homeHref="/pos"
      homeLabel="Back to register"
    />
  );
}
