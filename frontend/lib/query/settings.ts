import { queryOptions } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import type {
  AdminSettingsData,
  PublicSettingsData,
  PublicSettings,
} from "@/types/settings";

export const DEFAULT_PUBLIC_SETTINGS: PublicSettings = {
  store_name: "VoKi Mini Mart 24/7",
  store_address: "Phnom Penh, Cambodia",
  store_phone: "",
  exchange_rate_khr: 4100,
  tax_rate_percent: 0,
  low_stock_threshold: 10,
  receipt_footer: "Thank you for shopping at VoKi Mini Mart 24/7!",
};

export const PUBLIC_SETTINGS_KEY = ["settings", "public"] as const;
export const ADMIN_SETTINGS_KEY = ["admin-settings"] as const;

/** GET /settings (public/staff): live rate, tax, receipt footer and store info. */
export function publicSettingsQueryOptions() {
  return queryOptions({
    queryKey: PUBLIC_SETTINGS_KEY,
    queryFn: async ({ signal }) =>
      (await api<PublicSettingsData>("settings", { signal })).settings,
    staleTime: 60_000,
  });
}

/** GET /admin/settings */
export function adminSettingsQueryOptions() {
  return queryOptions({
    queryKey: ADMIN_SETTINGS_KEY,
    queryFn: async ({ signal }) =>
      (await api<AdminSettingsData>("admin/settings", { signal })).settings,
  });
}
