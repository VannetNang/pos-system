"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ErrorBox, PageShell, inputClass } from "@/components/admin/common";
import { api } from "@/lib/api/client";
import { errorMessage } from "@/lib/api/errors";
import { formatUsd } from "@/lib/format";
import {
  ADMIN_SETTINGS_KEY,
  PUBLIC_SETTINGS_KEY,
  adminSettingsQueryOptions,
} from "@/lib/query/settings";
import type { AdminSettingsData, StoreSettings } from "@/types/settings";

const labelClass = "text-sm font-semibold text-[#0d253f]";
const hintClass = "text-xs text-slate-500";

interface Draft {
  store_name: string;
  store_address: string;
  store_phone: string;
  exchange_rate_khr: string;
  tax_rate_percent: string;
  low_stock_threshold: string;
  receipt_footer: string;
  bakong_merchant_id: string;
  bakong_display_name: string;
}

function toDraft(settings: StoreSettings): Draft {
  return {
    store_name: settings.store_name ?? "",
    store_address: settings.store_address ?? "",
    store_phone: settings.store_phone ?? "",
    exchange_rate_khr: String(settings.exchange_rate_khr ?? 4100),
    tax_rate_percent: String(settings.tax_rate_percent ?? 0),
    low_stock_threshold: String(settings.low_stock_threshold ?? 10),
    receipt_footer: settings.receipt_footer ?? "",
    bakong_merchant_id: settings.bakong_merchant_id ?? "",
    bakong_display_name: settings.bakong_display_name ?? "",
  };
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className={labelClass}>{label}</span>
      {children}
      {hint ? <span className={`block ${hintClass}`}>{hint}</span> : null}
    </label>
  );
}

function GroupCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border-2 border-slate-200 bg-white">
      <div className="border-b-2 border-slate-200 px-4 py-3">
        <h2 className="font-bold text-[#0d253f]">{title}</h2>
        {description ? <p className="text-xs text-slate-600">{description}</p> : null}
      </div>
      <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function ReceiptPreview({ draft }: { draft: Draft }) {
  const rate = Number(draft.exchange_rate_khr) || 0;
  const taxRate = Number(draft.tax_rate_percent) || 0;
  const subtotal = 7.5;
  const tax = Math.round(subtotal * 100 * (taxRate / 100)) / 100;
  const total = subtotal + tax;
  const khr = Math.round(total * rate);

  return (
    <div className="min-w-0 rounded-xl border-2 border-slate-200 bg-white lg:sticky lg:top-20">
      <div className="flex items-center justify-between border-b-2 border-slate-200 px-4 py-3">
        <div>
          <h2 className="font-bold text-[#0d253f]">Receipt Preview</h2>
          <p className="text-xs text-slate-600">Live 80 mm thermal sample</p>
        </div>
        <span className="rounded-full bg-[#4cc9f0]/25 px-2.5 py-0.5 text-[11px] font-bold text-[#0d253f]">
          LIVE
        </span>
      </div>
      <div className="p-4">
        <div className="mx-auto w-full max-w-[300px] space-y-2.5 rounded-lg border border-dashed border-slate-300 bg-[#f4f7fa] p-4 font-mono text-[12px] leading-snug tabular-nums text-slate-900">
          <div className="text-center">
            <p className="text-sm font-extrabold">{draft.store_name || "Store name"}</p>
            {draft.store_address ? <p>{draft.store_address}</p> : null}
            {draft.store_phone ? <p>{draft.store_phone}</p> : null}
          </div>

          <div className="space-y-0.5 border-y border-dashed border-slate-400 py-2">
            <div className="flex justify-between gap-2">
              <span>Order</span>
              <span>#00001</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Cashier</span>
              <span>Demo Cashier</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Payment</span>
              <span>Cash</span>
            </div>
          </div>

          <div className="space-y-1">
            <div>
              <p className="font-semibold">Matcha Latte (Sample)</p>
              <div className="flex justify-between gap-2">
                <span>1 x $4.50</span>
                <span>$4.50</span>
              </div>
            </div>
            <div>
              <p className="font-semibold">Onigiri Set (Sample)</p>
              <div className="flex justify-between gap-2">
                <span>1 x $3.00</span>
                <span>$3.00</span>
              </div>
            </div>
          </div>

          <div className="space-y-0.5 border-t border-dashed border-slate-400 pt-2">
            <div className="flex justify-between gap-2">
              <span>Subtotal</span>
              <span>{formatUsd(subtotal)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Tax ({taxRate}%)</span>
              <span>{formatUsd(tax)}</span>
            </div>
            <div className="flex justify-between gap-2 text-sm font-extrabold">
              <span>TOTAL (USD)</span>
              <span>{formatUsd(total)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>TOTAL (KHR)</span>
              <span>{khr.toLocaleString("en-US")} ៛</span>
            </div>
          </div>

          <p className="border-t border-dashed border-slate-400 pt-2 text-center text-[11px]">
            {draft.receipt_footer || "Receipt footer appears here."}
          </p>
          <p className="text-center text-[11px] font-semibold text-[#0096c7]">
            Rate: 1 USD = {rate.toLocaleString("en-US")} KHR
          </p>
        </div>
      </div>
    </div>
  );
}

function SettingsForm({ initial }: { initial: StoreSettings }) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<Draft>(() => toDraft(initial));

  function set<K extends keyof Draft>(key: K, value: string) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api<AdminSettingsData>("admin/settings", { method: "PUT", body }),
    onSuccess: async (data) => {
      queryClient.setQueryData(ADMIN_SETTINGS_KEY, data.settings);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: PUBLIC_SETTINGS_KEY }),
        queryClient.invalidateQueries({ queryKey: ["admin"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-products"] }),
        queryClient.invalidateQueries({ queryKey: ["products"] }),
        queryClient.invalidateQueries({ queryKey: ["categories"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-categories"] }),
      ]);
      toast.success("Settings saved.");
    },
    onError: (error) => toast.error(errorMessage(error, "Could not save settings.")),
  });

  function submit(event: React.FormEvent) {
    event.preventDefault();
    save.mutate({
      store_name: draft.store_name.trim(),
      store_address: draft.store_address.trim(),
      store_phone: draft.store_phone.trim(),
      exchange_rate_khr: Number(draft.exchange_rate_khr),
      tax_rate_percent: Number(draft.tax_rate_percent),
      low_stock_threshold: Number(draft.low_stock_threshold),
      receipt_footer: draft.receipt_footer.trim(),
      bakong_merchant_id: draft.bakong_merchant_id.trim(),
      bakong_display_name: draft.bakong_display_name.trim(),
    });
  }

  return (
    <PageShell
      title="Store Settings"
      description="Store details, pricing, stock alerts and receipt text used across the POS."
      actions={
        <Button
          type="submit"
          form="settings-form"
          disabled={save.isPending}
          className="h-11 bg-[#0096c7] font-semibold text-white hover:bg-[#0077b6]"
        >
          {save.isPending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <Save className="size-4" aria-hidden />
          )}
          {save.isPending ? "Saving..." : "Save Settings"}
        </Button>
      }
    >
      <form id="settings-form" onSubmit={submit} className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <GroupCard title="Store Info" description="Shown on receipts and across the POS.">
            <Field label="Store name">
              <Input
                value={draft.store_name}
                onChange={(event) => set("store_name", event.target.value)}
                className={inputClass}
                required
                maxLength={255}
              />
            </Field>
            <Field label="Store phone" hint="Optional">
              <Input
                value={draft.store_phone}
                onChange={(event) => set("store_phone", event.target.value)}
                className={inputClass}
                maxLength={50}
                placeholder="+855 ..."
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Store address">
                <Input
                  value={draft.store_address}
                  onChange={(event) => set("store_address", event.target.value)}
                  className={inputClass}
                  maxLength={255}
                />
              </Field>
            </div>
          </GroupCard>

          <GroupCard title="Currency & Tax" description="KHR conversion and tax applied at checkout.">
            <Field label="Exchange rate (KHR per 1 USD)" hint="Positive whole number, e.g. 4100.">
              <Input
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                value={draft.exchange_rate_khr}
                onChange={(event) => set("exchange_rate_khr", event.target.value)}
                className={inputClass}
                required
              />
            </Field>
            <Field label="Tax rate (%)" hint="Between 0 and 100.">
              <Input
                type="number"
                inputMode="decimal"
                min={0}
                max={100}
                step="0.01"
                value={draft.tax_rate_percent}
                onChange={(event) => set("tax_rate_percent", event.target.value)}
                className={inputClass}
                required
              />
            </Field>
          </GroupCard>

          <GroupCard title="Inventory Alerts" description="Products at or below this stock level are flagged low stock.">
            <Field label="Low stock threshold (units)" hint="Positive whole number.">
              <Input
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                value={draft.low_stock_threshold}
                onChange={(event) => set("low_stock_threshold", event.target.value)}
                className={inputClass}
                required
              />
            </Field>
          </GroupCard>

          <GroupCard title="Bakong KHQR & Receipt" description="Payment display name and footer text on receipts.">
            <Field label="Bakong merchant ID" hint="Optional">
              <Input
                value={draft.bakong_merchant_id}
                onChange={(event) => set("bakong_merchant_id", event.target.value)}
                className={inputClass}
                maxLength={255}
                placeholder="e.g. voki_minimart@wing"
              />
            </Field>
            <Field label="Bakong display name" hint="Optional">
              <Input
                value={draft.bakong_display_name}
                onChange={(event) => set("bakong_display_name", event.target.value)}
                className={inputClass}
                maxLength={255}
                placeholder="VoKi Mini Mart 24/7"
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Receipt footer">
                <textarea
                  value={draft.receipt_footer}
                  onChange={(event) => set("receipt_footer", event.target.value)}
                  rows={3}
                  maxLength={500}
                  className="w-full rounded-lg border-2 border-slate-300 bg-white px-3 py-2 text-sm font-medium text-[#0d253f] outline-none transition-colors focus:border-[#0096c7] focus:ring-2 focus:ring-[#4cc9f0]/40"
                />
              </Field>
            </div>
          </GroupCard>
        </div>

        <ReceiptPreview draft={draft} />
      </form>
    </PageShell>
  );
}

export function SettingsManager() {
  const settings = useQuery(adminSettingsQueryOptions());

  if (settings.isPending) {
    return (
      <PageShell title="Store Settings" description="Store details, pricing, stock alerts and receipt text used across the POS.">
        <div className="grid gap-3 sm:grid-cols-2" aria-busy="true">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-32 animate-pulse rounded-xl border-2 border-slate-200 bg-slate-200/70" />
          ))}
        </div>
      </PageShell>
    );
  }

  if (settings.isError) {
    return (
      <PageShell title="Store Settings">
        <ErrorBox error={settings.error} onRetry={() => void settings.refetch()} />
      </PageShell>
    );
  }

  return <SettingsForm initial={settings.data} />;
}
