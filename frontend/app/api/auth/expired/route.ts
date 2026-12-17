import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/session-crypto";

export const dynamic = "force-dynamic";

/**
 * GET /api/auth/expired: landing point when Laravel says the token is dead.
 * Clears the cookie and goes to /login. This has to be a Route Handler: pages
 * cannot delete cookies, and redirecting to /login with a stale cookie would
 * bounce straight back into the app.
 */
export function GET(request: Request) {
  const response = NextResponse.redirect(new URL("/login?expired=1", request.url));

  response.cookies.delete(SESSION_COOKIE);

  return response;
}
