import { NextResponse } from "next/server";
import * as z from "zod";
import { getApiUrl } from "@/lib/env";
import { clientIp, isSameOrigin } from "@/lib/csrf";
import { createSession } from "@/lib/session";
import { loginSchema } from "@/schemas/auth";
import type { Role } from "@/types/user";

export const dynamic = "force-dynamic";

const upstreamSchema = z.object({
  data: z.object({
    token: z.string().min(1),
    user: z.object({
      id: z.number(),
      name: z.string(),
      email: z.string(),
      role: z.enum(["admin", "staff"]),
    }),
  }),
});

function fail(status: number, message: string, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ status: "error", message, ...extra }, { status });
}

/**
 * POST /api/auth/login: validates with the shared Zod schema, calls Laravel,
 * stores {token, user} in an encrypted httpOnly cookie and returns only the user.
 * The token is never sent to the browser.
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return fail(403, "Cross-site request blocked.", { code: "BAD_ORIGIN" });
  }

  const json: unknown = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(json);

  if (!parsed.success) {
    return NextResponse.json(
      {
        message: "The given data was invalid.",
        errors: z.flattenError(parsed.error).fieldErrors,
      },
      { status: 422 },
    );
  }

  const ip = clientIp(request);

  let upstream: Response;

  try {
    upstream = await fetch(`${getApiUrl()}/user/login`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(ip ? { "X-Forwarded-For": ip } : {}),
      },
      body: JSON.stringify(parsed.data),
      cache: "no-store",
    });
  } catch {
    return fail(503, "Cannot reach the server. Please try again.", {
      code: "NETWORK",
    });
  }

  const body: unknown = await upstream.json().catch(() => null);

  if (!upstream.ok) {
    // 401 wrong credentials, 403 ACCOUNT_DEACTIVATED, 422 fields, 429 throttled
    const passthrough =
      typeof body === "object" && body !== null
        ? body
        : { status: "error", message: "Login failed." };

    return NextResponse.json(passthrough, { status: upstream.status });
  }

  const result = upstreamSchema.safeParse(body);

  if (!result.success) {
    return fail(502, "Unexpected response from the server.");
  }

  const { token, user } = result.data.data;
  const role: Role = user.role;

  await createSession({ token, user: { ...user, role } });

  return NextResponse.json({
    status: "success",
    message: "Logged in.",
    data: { user: { ...user, role } },
  });
}
