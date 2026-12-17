"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useCartStore } from "@/stores/cart-store";

/** POST /api/auth/logout, then wipe every client-side trace of the session. */
export function useLogout() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isPending, setIsPending] = useState(false);

  async function logout() {
    setIsPending(true);

    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: "{}",
        credentials: "same-origin",
      });
    } catch {
      toast.error("Could not reach the server, signing out locally.");
    }

    useCartStore.getState().clear();
    queryClient.clear();
    router.replace("/login");
    router.refresh();
  }

  return { logout, isPending };
}
