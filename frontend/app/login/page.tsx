import type { Metadata } from "next";
import { Store } from "lucide-react";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ expired?: string }>;
}) {
  const { expired } = await searchParams;

  // Demo shortcuts are for local development; opt in elsewhere with NEXT_PUBLIC_DEMO_LOGINS=true.
  const showDemo =
    process.env.NODE_ENV === "development" ||
    process.env.NEXT_PUBLIC_DEMO_LOGINS === "true";

  return (
    <main className="flex min-h-svh items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-md rounded-2xl border-2 border-slate-200 bg-white p-8 shadow-xl">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-slate-900 text-white">
            <Store className="size-8" aria-hidden />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">POS System</h1>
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
