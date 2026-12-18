import type { Metadata, Viewport } from "next";
import "./globals.css";
import { QueryProvider } from "@/components/providers/query-provider";
import { ConnectionBanner } from "@/components/shared/connection-banner";
import { Toaster } from "@/components/ui/sonner";

export const metadata: Metadata = {
  title: { default: "POS", template: "%s | POS" },
  description: "Point of sale for cashiers and shop owners.",
  icons: {
    icon: [{ url: "/favicon-web.svg", type: "image/svg+xml" }],
    shortcut: "/favicon-web.svg",
  },
};

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="light">
      <body className="min-h-svh bg-background font-sans text-foreground antialiased">
        <QueryProvider>
          <ConnectionBanner />
          {children}
        </QueryProvider>
        <Toaster position="top-center" richColors />
      </body>
    </html>
  );
}
