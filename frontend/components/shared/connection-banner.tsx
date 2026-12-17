"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CloudOff, RefreshCw, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { reportConnection } from "@/lib/api/connection";
import { useConnectionState } from "@/lib/api/use-connection";

/**
 * Shows when the browser is offline or the backend cannot be reached
 * (network failure or 502/503/504 from /api/bff). Clears itself as soon as a
 * request succeeds again.
 */
export function ConnectionBanner() {
  const state = useConnectionState();
  const queryClient = useQueryClient();

  useEffect(() => {
    function goOffline() {
      reportConnection("offline");
    }

    function goOnline() {
      reportConnection("ok");
      void queryClient.invalidateQueries();
    }

    if (!navigator.onLine) goOffline();

    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);

    return () => {
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
    };
  }, [queryClient]);

  if (state === "ok") return null;

  const offline = state === "offline";

  return (
    <div
      role="alert"
      className="no-print sticky top-0 z-100 flex flex-wrap items-center justify-center gap-3 bg-red-700 px-4 py-2 text-sm font-semibold text-white"
    >
      {offline ? <WifiOff className="size-4" aria-hidden /> : <CloudOff className="size-4" aria-hidden />}
      <span>
        {offline
          ? "You are offline. Sales cannot be completed until the connection is back."
          : "Cannot reach the server. Check that the backend is running and the network is up."}
      </span>
      <Button
        type="button"
        size="sm"
        onClick={() => void queryClient.invalidateQueries()}
        className="h-8 bg-white text-red-800 hover:bg-red-50"
      >
        <RefreshCw className="size-3.5" aria-hidden /> Retry
      </Button>
    </div>
  );
}
