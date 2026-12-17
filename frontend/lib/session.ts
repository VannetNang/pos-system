import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { isSecureCookie } from "@/lib/env";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  decryptSession,
  encryptSession,
} from "@/lib/session-crypto";
import type { Session } from "@/types/user";

/** Writes the encrypted httpOnly session cookie. Route Handlers / Server Actions only. */
export async function createSession(session: Session): Promise<void> {
  const store = await cookies();

  store.set(SESSION_COOKIE, await encryptSession(session), {
    httpOnly: true,
    secure: isSecureCookie(),
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function deleteSession(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

/**
 * Current session or null. Decrypts the cookie locally (no network) and is
 * memoised per request, so layouts and pages can call it freely.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  const store = await cookies();

  return decryptSession(store.get(SESSION_COOKIE)?.value);
});
