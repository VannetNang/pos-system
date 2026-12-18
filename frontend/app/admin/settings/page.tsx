import type { Metadata } from "next";
import { SettingsManager } from "@/components/admin/settings/settings-manager";

export const metadata: Metadata = { title: "Store Settings" };

export default function AdminSettingsPage() {
  return <SettingsManager />;
}
