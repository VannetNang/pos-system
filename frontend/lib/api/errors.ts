import * as z from "zod";
import type { ApiErrorBody } from "@/types/api";
import type { Order, StockShortage } from "@/types/order";

/** Any non-2xx answer from Laravel (or a network failure) as one typed error. */
export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly data?: unknown;
  /** Laravel 422 field errors: { field: ["message"] } */
  readonly fieldErrors?: Record<string, string[]>;

  constructor(
    status: number,
    message: string,
    options: {
      code?: string;
      data?: unknown;
      fieldErrors?: Record<string, string[]>;
    } = {},
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = options.code;
    this.data = options.data;
    this.fieldErrors = options.fieldErrors;
  }

  get isUnauthenticated(): boolean {
    return this.status === 401 || this.code === "ACCOUNT_DEACTIVATED";
  }
}

const bodySchema = z.object({
  message: z.string().optional(),
  error: z.string().optional(),
  code: z.string().optional(),
  data: z.unknown().optional(),
  errors: z.record(z.string(), z.array(z.string())).optional(),
});

/** Turns an error response body into an ApiError (tolerates non-JSON bodies). */
export function toApiError(status: number, body: unknown): ApiError {
  const parsed = bodySchema.safeParse(body);
  const b: ApiErrorBody = parsed.success ? parsed.data : {};

  return new ApiError(status, b.message ?? b.error ?? `Request failed (${status})`, {
    code: b.code,
    data: b.data,
    fieldErrors: b.errors,
  });
}

const shortagesSchema = z.object({
  items: z.array(
    z.object({
      product_id: z.number(),
      product_name: z.string(),
      requested: z.number(),
      available: z.number(),
    }),
  ),
});

/** The shortage list of a 422 INSUFFICIENT_STOCK error, otherwise null. */
export function stockShortages(error: unknown): StockShortage[] | null {
  if (!(error instanceof ApiError) || error.code !== "INSUFFICIENT_STOCK") {
    return null;
  }

  const parsed = shortagesSchema.safeParse(error.data);

  return parsed.success ? parsed.data.items : null;
}

/** The order attached to a 409 ALREADY_PAID error, otherwise null. */
export function paidOrderFromError(error: unknown): Order | null {
  if (!(error instanceof ApiError) || error.code !== "ALREADY_PAID") {
    return null;
  }

  const data = error.data;

  if (typeof data === "object" && data !== null && "order" in data) {
    const order = (data as { order: unknown }).order;

    if (typeof order === "object" && order !== null && "id" in order) {
      return order as Order;
    }
  }

  return null;
}

export function errorMessage(error: unknown, fallback = "Something went wrong."): string {
  return error instanceof Error && error.message ? error.message : fallback;
}
