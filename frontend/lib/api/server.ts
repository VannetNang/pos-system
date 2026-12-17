import "server-only";
import { redirect } from "next/navigation";
import { getApiUrl } from "@/lib/env";
import { getSession } from "@/lib/session";
import { ApiError, toApiError } from "@/lib/api/errors";
import { buildQuery, type QueryValue } from "@/lib/api/query-string";

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface ApiFetchOptions {
  method?: Method;
  /** JSON-serialised, or sent as-is when it is FormData (multipart). */
  body?: unknown;
  query?: Record<string, QueryValue>;
  /** Defaults to the logged-in user's token. */
  token?: string;
}

/**
 * Typed fetch for Server Components, Server Actions and Route Handlers.
 * - adds the bearer token from the encrypted session cookie
 * - unwraps `{ status, message, data }` and returns `data`
 * - throws ApiError for every non-2xx answer
 * - a dead session (401 / deactivated) sends the user through /api/auth/expired,
 *   which clears the cookie and lands on /login
 */
export async function apiFetch<T>(
  path: string,
  options: ApiFetchOptions = {},
): Promise<T> {
  const token = options.token ?? (await getSession())?.token;
  const isForm = options.body instanceof FormData;

  const headers: Record<string, string> = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.body !== undefined && !isForm) {
    headers["Content-Type"] = "application/json";
  }

  let response: Response;

  try {
    response = await fetch(
      `${getApiUrl()}/${path.replace(/^\/+/, "")}${buildQuery(options.query)}`,
      {
        method: options.method ?? "GET",
        headers,
        body:
          options.body === undefined
            ? undefined
            : isForm
              ? (options.body as FormData)
              : JSON.stringify(options.body),
        cache: "no-store",
      },
    );
  } catch {
    throw new ApiError(503, "Cannot reach the server. Check your connection.", {
      code: "NETWORK",
    });
  }

  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const error = toApiError(response.status, body);

    if (error.isUnauthenticated) {
      redirect("/api/auth/expired");
    }

    throw error;
  }

  // Envelope -> data. GET /user returns a bare object, which we pass through.
  if (typeof body === "object" && body !== null && "status" in body && "data" in body) {
    return (body as { data: T }).data;
  }

  return body as T;
}
