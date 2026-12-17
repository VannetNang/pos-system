import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, decryptSession } from "@/lib/session-crypto";

/**
 * Optimistic route protection. It only decrypts the cookie (no network call),
 * so it adds ~0ms to navigation. The real checks live in the Data Access Layer
 * (`verifySession` / `requireAdmin`) and in Laravel itself.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const session = await decryptSession(request.cookies.get(SESSION_COOKIE)?.value);

  const home = session?.user.role === "admin" ? "/admin" : "/pos";

  if (pathname === "/") {
    return NextResponse.redirect(new URL(session ? home : "/login", request.url));
  }

  if (pathname === "/login") {
    // A visit with ?expired=1 comes from /api/auth/expired, which cleared the cookie.
    return session
      ? NextResponse.redirect(new URL(home, request.url))
      : NextResponse.next();
  }

  const isAdminArea = pathname === "/admin" || pathname.startsWith("/admin/");
  const isPosArea = pathname === "/pos" || pathname.startsWith("/pos/");

  if (isAdminArea || isPosArea) {
    if (!session) {
      return NextResponse.redirect(new URL("/login", request.url));
    }

    if (isAdminArea && session.user.role !== "admin") {
      return NextResponse.redirect(new URL("/pos", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
