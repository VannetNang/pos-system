import "server-only";
import { EncryptJWT, jwtDecrypt } from "jose";
import { getSessionSecret } from "@/lib/env";
import type { Session, SessionUser } from "@/types/user";

export const SESSION_COOKIE = "pos_session";

/** A shift is shorter than this; the cashier simply logs in again the next day. */
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 12;

let keyPromise: Promise<Uint8Array> | null = null;

/** 32-byte AES-256-GCM key derived from SESSION_SECRET. */
function getKey(): Promise<Uint8Array> {
  keyPromise ??= crypto.subtle
    .digest("SHA-256", new TextEncoder().encode(getSessionSecret()))
    .then((buffer) => new Uint8Array(buffer));

  return keyPromise;
}

function isSessionUser(value: unknown): value is SessionUser {
  if (typeof value !== "object" || value === null) return false;

  const user = value as Record<string, unknown>;

  return (
    typeof user.id === "number" &&
    typeof user.name === "string" &&
    typeof user.email === "string" &&
    (user.role === "admin" || user.role === "staff")
  );
}

/** Encrypts the session (token + user) into a compact JWE string for the cookie. */
export async function encryptSession(session: Session): Promise<string> {
  return new EncryptJWT({ token: session.token, user: session.user })
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .encrypt(await getKey());
}

/**
 * Decrypts the cookie value. Returns null for a missing, tampered or expired
 * cookie. No network call: this is what makes the proxy and layouts fast.
 */
export async function decryptSession(
  value: string | undefined,
): Promise<Session | null> {
  if (!value) return null;

  try {
    const { payload } = await jwtDecrypt(value, await getKey());

    if (typeof payload.token !== "string" || !isSessionUser(payload.user)) {
      return null;
    }

    return { token: payload.token, user: payload.user };
  } catch {
    return null;
  }
}
