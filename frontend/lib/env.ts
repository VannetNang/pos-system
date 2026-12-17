import "server-only";

/** Laravel base URL, e.g. http://localhost:8000/api. Server-side only. */
export function getApiUrl(): string {
  const url = process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL;

  if (!url) {
    throw new Error(
      "API_URL is not set. Add API_URL=http://localhost:8000/api to frontend/.env.local",
    );
  }

  return url.replace(/\/+$/, "");
}

const DEV_ONLY_SECRET = "dev-only-insecure-session-secret-change-me-0123456789";

/** Secret used to encrypt the session cookie. Must be 32+ characters in production. */
export function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;

  if (secret && secret.length >= 32) {
    return secret;
  }

  if (process.env.NODE_ENV === "development") {
    return DEV_ONLY_SECRET;
  }

  throw new Error(
    "SESSION_SECRET must be set to a random string of at least 32 characters (e.g. `openssl rand -base64 32`).",
  );
}

/** Secure cookies need https. Override with SESSION_COOKIE_SECURE=false for `next start` over http (e.g. Safari on localhost). */
export function isSecureCookie(): boolean {
  const override = process.env.SESSION_COOKIE_SECURE;

  if (override === "true") return true;
  if (override === "false") return false;

  return process.env.NODE_ENV === "production";
}
