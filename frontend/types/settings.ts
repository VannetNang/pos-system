export interface StoreSettings {
  store_name: string;
  store_address: string;
  store_phone: string;
  exchange_rate_khr: number;
  tax_rate_percent: number;
  low_stock_threshold: number;
  receipt_footer: string;
  bakong_merchant_id: string;
  bakong_display_name: string;
}

/** GET /settings (public/staff) -> data.settings */
export type PublicSettings = Pick<
  StoreSettings,
  | "store_name"
  | "store_address"
  | "store_phone"
  | "exchange_rate_khr"
  | "tax_rate_percent"
  | "low_stock_threshold"
  | "receipt_footer"
>;

export interface AdminSettingsData {
  settings: StoreSettings;
}

export interface PublicSettingsData {
  settings: PublicSettings;
}
