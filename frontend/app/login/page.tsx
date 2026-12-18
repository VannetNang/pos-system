import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ expired?: string }>;
}) {
  const { expired } = await searchParams;

  // Demo shortcuts show by default; turn them off with NEXT_PUBLIC_SHOW_DEMO_CREDENTIALS=false.
  const showDemo = process.env.NEXT_PUBLIC_SHOW_DEMO_CREDENTIALS !== "false";

  return (
    <main className="flex min-h-svh items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-md rounded-2xl border-2 border-slate-200 bg-white p-8 shadow-xl">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/favicon.svg" alt="VoKi Mini Mart 24/7 logo" className="size-14" />
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">VoKi Mini Mart 24/7</h1>
            <p className="text-sm text-slate-600">
              Sign in with the account your administrator gave you.
            </p>
          </div>
        </div>

        <LoginForm showDemo={showDemo} sessionExpired={expired === "1"} />
      </div>
    </main>
  );
}
