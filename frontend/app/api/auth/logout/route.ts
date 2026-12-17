import { NextResponse } from "next/server";
import { getApiUrl } from "@/lib/env";
import { isSameOrigin } from "@/lib/csrf";
import { deleteSession, getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

/** POST /api/auth/logout: revokes the Sanctum token, then clears the cookie. */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json(
      { status: "error", message: "Cross-site request blocked." },
      { status: 403 },
    );
  }

  const session = await getSession();

  if (session) {
    // Best effort: the cookie is cleared even if Laravel is unreachable.
    await fetch(`${getApiUrl()}/user/logout`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${session.token}`,
      },
      cache: "no-store",
    }).catch(() => undefined);
  }

  await deleteSession();

  return NextResponse.json({ status: "success", message: "Logged out.", data: {} });
}
