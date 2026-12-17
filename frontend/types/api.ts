// Envelope and shared shapes of the Laravel v2 API (see backend/docs/API.md).

export interface Pagination {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  from: number | null;
  to: number | null;
}

/** { status: "success", message, data } */
export interface ApiSuccess<T> {
  status: "success";
  message: string;
  data: T;
}

/**
 * Error bodies come in two flavours:
 *  - our envelope: { status: "error", message, code?, data? }
 *  - Laravel validation (422): { message, errors: { field: string[] } }
 */
export interface ApiErrorBody {
  status?: "error";
  message?: string;
  code?: string;
  data?: unknown;
  errors?: Record<string, string[]>;
  /** older clients: duplicate of `message` on the login route */
  error?: string;
}

/** Known `code` values returned by the API. */
export type ApiErrorCode =
  | "INSUFFICIENT_STOCK"
  | "KHQR_UNAVAILABLE"
  | "ALREADY_PAID"
  | "ACCOUNT_DEACTIVATED"
  | "SELF_PROTECTION"
  | "USER_HAS_ORDERS"
  | "RANGE_TOO_LARGE"
  | "NETWORK";
