import { ApiError, toApiError } from "@/lib/api/errors";
import { reportConnection } from "@/lib/api/connection";
import { buildQuery, type QueryValue } from "@/lib/api/query-string";

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface ApiOptions {
  method?: Method;
  body?: unknown;
  query?: Record<string, QueryValue>;
  signal?: AbortSignal;
}

/**
 * Typed fetch for Client Components (TanStack Query). It talks to our own
 * origin (`/api/bff/*`); the Route Handler adds the bearer token from the
 * httpOnly cookie, so the token never reaches the browser.
 *
 * `path` is the Laravel path without `/api`, e.g. "products" or "orders/12".
 */
export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const hasBody = options.body !== undefined;
  const isForm = options.body instanceof FormData;

  let response: Response;

  try {
    response = await fetch(
      `/api/bff/${path.replace(/^\/+/, "")}${buildQuery(options.query)}`,
      {
        method: options.method ?? "GET",
        headers: {
          Accept: "application/json",
          // For FormData the browser sets the multipart boundary itself.
          ...(hasBody && !isForm ? { "Content-Type": "application/json" } : {}),
        },
        body: !hasBody
          ? undefined
          : isForm
            ? (options.body as FormData)
            : JSON.stringify(options.body),
        signal: options.signal,
        credentials: "same-origin",
      },
    );
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }

    reportConnection(typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "unreachable");

    throw new ApiError(503, "Cannot reach the server. Check your connection.", {
      code: "NETWORK",
    });
  }

  const body: unknown = await response.json().catch(() => null);

  // 502/503/504 from the BFF mean Laravel is unreachable. KHQR_UNAVAILABLE is a 502 too,
  // but then Laravel answered (Bakong is the one that is down), so it is not a connection problem.
  const failedCode =
    typeof body === "object" && body !== null && "code" in body ? (body as { code?: unknown }).code : undefined;
  const backendDown = [502, 503, 504].includes(response.status) && failedCode !== "KHQR_UNAVAILABLE";

  reportConnection(backendDown ? "unreachable" : "ok");

  if (!response.ok) {
    const error = toApiError(response.status, body);

    // Session ended (logged out elsewhere, token revoked, account deactivated).
    if (error.isUnauthenticated && typeof window !== "undefined") {
      window.location.assign("/api/auth/expired");
    }

    throw error;
  }

  if (typeof body === "object" && body !== null && "status" in body && "data" in body) {
    return (body as { data: T }).data;
  }

  return body as T;
}
