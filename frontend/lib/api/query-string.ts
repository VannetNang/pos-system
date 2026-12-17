export type QueryValue = string | number | boolean | null | undefined;

/** "?a=1&b=x" (empty values are skipped; booleans become 1/0). Returns "" when empty. */
export function buildQuery(params: Record<string, QueryValue> = {}): string {
  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;

    search.set(key, typeof value === "boolean" ? (value ? "1" : "0") : String(value));
  }

  const text = search.toString();

  return text ? `?${text}` : "";
}
