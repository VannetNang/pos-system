import "server-only";

/**
 * CSRF guard for cookie-authenticated mutations. Browsers always send `Origin`
 * on cross-site POSTs, so a mismatch means the request did not come from our UI.
 * (The cookie is also SameSite=Lax, which blocks most cross-site sends already.)
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");

  if (!origin) return false;

  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");

  try {
    return host !== null && new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function clientIp(request: Request): string | null {
  const forwarded = request.headers.get("x-forwarded-for");

  return forwarded ? forwarded.split(",")[0].trim() : null;
}
