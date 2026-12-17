import { ApiError } from "@/lib/api/errors";

export interface ActionResult {
  success: boolean;
  message?: string;
  errors?: Record<string, string[]>;
  /** Echo of the submitted text fields so a failed form keeps what was typed. */
  inputs?: Record<string, FormDataEntryValue | null>;
}

/** Maps an ApiError to what the form components render. Re-throws everything else (including Next redirects). */
export function toActionResult(error: unknown): ActionResult {
  if (error instanceof ApiError) {
    return { success: false, message: error.message, errors: error.fieldErrors };
  }

  throw error;
}
