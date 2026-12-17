import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import type { Session } from "@/types/user";

/**
 * Use in layouts/pages/actions. Redirects to /login without a valid session.
 * Cheap: cookie decryption only, memoised per request.
 */
export const verifySession = cache(async (): Promise<Session> => {
  const session = await getSession();

  if (!session) {
    redirect("/login");
  }

  return session;
});

/** Same as verifySession, but staff are sent to the POS. */
export const requireAdmin = cache(async (): Promise<Session> => {
  const session = await verifySession();

  if (session.user.role !== "admin") {
    redirect("/pos");
  }

  return session;
});

export function homePathFor(role: Session["user"]["role"]): "/admin" | "/pos" {
  return role === "admin" ? "/admin" : "/pos";
}
