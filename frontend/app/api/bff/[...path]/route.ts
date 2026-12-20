import { NextResponse, type NextRequest } from "next/server";
import { getApiUrl } from "@/lib/env";
import { clientIp, isSameOrigin } from "@/lib/csrf";
import { deleteSession, getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Only these Laravel resources are reachable from the browser. */
const ALLOWED_ROOTS = new Set(["products", "categories", "orders", "users", "admin", "settings", "shifts"]);

type Context = { params: Promise<{ path: string[] }> };

function json(status: number, message: string, code?: string) {
  return NextResponse.json({ status: "error", message, ...(code ? { code } : {}) }, { status });
}

async function forward(request: NextRequest, context: Context): Promise<NextResponse> {
  const { path } = await context.params;

  if (path.length === 0 || !ALLOWED_ROOTS.has(path[0]) || path.includes("..")) {
    return json(404, "Resource not found.");
  }

  const isRead = request.method === "GET" || request.method === "HEAD";

  if (!isRead) {
    if (!isSameOrigin(request)) {
      return json(403, "Cross-site request blocked.", "BAD_ORIGIN");
    }

    const contentType = request.headers.get("content-type") ?? "";
    const isJson = contentType.includes("application/json");
    // Image uploads are the only multipart requests we accept.
    const isUpload = contentType.includes("multipart/form-data") && path[0] === "products";

    // A bodyless DELETE/POST has no content type at all, which is fine.
    if (contentType !== "" && !isJson && !isUpload) {
      return json(415, "Unsupported content type.");
    }
  }

  const session = await getSession();

  if (!session) {
    return json(401, "Unauthenticated.");
  }

  const ip = clientIp(request);
  const incomingType = request.headers.get("content-type");
  const target = `${getApiUrl()}/${path.map(encodeURIComponent).join("/")}${request.nextUrl.search}`;

  let upstream: Response;

  try {
    upstream = await fetch(target, {
      method: request.method,
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${session.token}`,
        ...(isRead || !incomingType ? {} : { "Content-Type": incomingType }),
        ...(ip ? { "X-Forwarded-For": ip } : {}),
      },
      body: isRead || !incomingType ? undefined : await request.arrayBuffer(),
      cache: "no-store",
    });
  } catch {
    return json(503, "Cannot reach the server. Please try again.", "NETWORK");
  }

  const text = await upstream.text();
  let body: unknown = null;

  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }

  const code =
    typeof body === "object" && body !== null && "code" in body
      ? (body as { code?: unknown }).code
      : undefined;

  // Token revoked or account deactivated: drop the cookie so the UI re-authenticates.
  if (upstream.status === 401 || code === "ACCOUNT_DEACTIVATED") {
    await deleteSession();
  }

  return NextResponse.json(
    body ?? { status: "error", message: "Unexpected response from the server." },
    { status: body === null && upstream.ok ? 502 : upstream.status },
  );
}

export const GET = forward;
export const POST = forward;
export const PUT = forward;
export const PATCH = forward;
export const DELETE = forward;
