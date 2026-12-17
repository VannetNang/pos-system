"use client";

import { useSyncExternalStore } from "react";
import { getConnectionState, subscribeConnection, type ConnectionState } from "@/lib/api/connection";

export function useConnectionState(): ConnectionState {
  return useSyncExternalStore(subscribeConnection, getConnectionState, () => "ok" as const);
}
