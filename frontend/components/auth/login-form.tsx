"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, Loader2, LogIn, ShieldCheck, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { loginSchema, type LoginValues } from "@/schemas/auth";
import type { Role } from "@/types/user";

interface Banner {
  tone: "error" | "warning";
  title: string;
  text: string;
}

const DEMO_ACCOUNTS: { label: string; role: Role; email: string; password: string }[] = [
  { label: "Admin", role: "admin", email: "Boing@gmail.com", password: "password" },
  { label: "Staff (Cashier)", role: "staff", email: "cashier@example.com", password: "password" },
];

interface LoginResponseBody {
  message?: string;
  code?: string;
  errors?: Record<string, string[]>;
  data?: { user?: { role?: Role } };
}

export function LoginForm({
  showDemo,
  sessionExpired,
}: {
  showDemo: boolean;
  sessionExpired: boolean;
}) {
  const router = useRouter();
  const [banner, setBanner] = useState<Banner | null>(
    sessionExpired
      ? {
          tone: "warning",
          title: "You were signed out",
          text: "Your session ended. Please sign in again.",
        }
      : null,
  );

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: LoginValues) {
    setBanner(null);

    let response: Response;

    try {
      response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(values),
        credentials: "same-origin",
      });
    } catch {
      setBanner({
        tone: "error",
        title: "No connection",
        text: "Cannot reach the server. Check your connection and try again.",
      });
      return;
    }

    const body = (await response.json().catch(() => null)) as LoginResponseBody | null;

    if (response.ok) {
      const role = body?.data?.user?.role;

      router.replace(role === "admin" ? "/admin" : "/pos");
      router.refresh();
      return;
    }

    if (response.status === 422 && body?.errors) {
      for (const [field, messages] of Object.entries(body.errors)) {
        if ((field === "email" || field === "password") && messages[0]) {
          setError(field, { type: "server", message: messages[0] });
        }
      }
      return;
    }

    if (response.status === 403 && body?.code === "ACCOUNT_DEACTIVATED") {
      setBanner({
        tone: "warning",
        title: "Account deactivated",
        text: "This account has been deactivated. Please contact your administrator.",
      });
      return;
    }

    if (response.status === 429) {
      setBanner({
        tone: "error",
        title: "Too many attempts",
        text: "Please wait a minute before trying again.",
      });
      return;
    }

    if (response.status === 401) {
      setBanner({
        tone: "error",
        title: "Sign in failed",
        text: "Incorrect email or password.",
      });
      return;
    }

    setBanner({
      tone: "error",
      title: "Something went wrong",
      text: body?.message ?? "Please try again.",
    });
  }

  function fillDemo(email: string, password: string) {
    setValue("email", email, { shouldValidate: true });
    setValue("password", password, { shouldValidate: true });
    setBanner(null);
  }

  return (
    <div className="space-y-6">
      {banner ? (
        <div
          role="alert"
          className={
            banner.tone === "warning"
              ? "flex gap-3 rounded-xl border-2 border-amber-500 bg-amber-50 p-4 text-amber-950"
              : "flex gap-3 rounded-xl border-2 border-red-600 bg-red-50 p-4 text-red-950"
          }
        >
          <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden />
          <div>
            <p className="font-semibold">{banner.title}</p>
            <p className="text-sm">{banner.text}</p>
          </div>
        </div>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        <div className="space-y-2">
          <Label htmlFor="email" className="text-base font-semibold">
            Email
          </Label>
          <Input
            id="email"
            type="email"
            autoComplete="username"
            inputMode="email"
            placeholder="you@shop.com"
            aria-invalid={errors.email ? true : undefined}
            className="h-12 border-2 border-slate-300 text-base"
            {...register("email")}
          />
          {errors.email ? (
            <p className="text-sm font-medium text-red-700">{errors.email.message}</p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="password" className="text-base font-semibold">
            Password
          </Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            placeholder={"\u2022".repeat(8)}
            aria-invalid={errors.password ? true : undefined}
            className="h-12 border-2 border-slate-300 text-base"
            {...register("password")}
          />
          {errors.password ? (
            <p className="text-sm font-medium text-red-700">{errors.password.message}</p>
          ) : null}
        </div>

        <Button
          type="submit"
          disabled={isSubmitting}
          className="h-12 w-full bg-[#0d253f] text-base font-semibold text-white hover:bg-[#0d253f]/90"
        >
          {isSubmitting ? (
            <Loader2 className="size-5 animate-spin" aria-hidden />
          ) : (
            <LogIn className="size-5" aria-hidden />
          )}
          {isSubmitting ? "Signing in..." : "Sign in"}
        </Button>
      </form>

      {showDemo ? (
        <div className="rounded-xl border-2 border-dashed border-[#0d253f]/25 bg-[#0d253f]/[0.03] p-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#0d253f]/70">
            Demo Accounts
          </p>
          <ul className="space-y-2">
            {DEMO_ACCOUNTS.map((account) => (
              <li
                key={account.role}
                className="flex items-center gap-3 rounded-lg border-2 border-[#0d253f]/10 bg-white p-3"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#4cc9f0]/20">
                  {account.role === "admin" ? (
                    <ShieldCheck className="size-5 text-[#0d253f]" aria-hidden />
                  ) : (
                    <UserRound className="size-5 text-[#0d253f]" aria-hidden />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#0d253f]">{account.label}</p>
                  <p className="truncate text-xs text-slate-600">
                    {account.email} / {account.password}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => fillDemo(account.email, account.password)}
                  aria-label={`Fill ${account.label} credentials`}
                  className="h-9 shrink-0 border-2 border-[#4cc9f0] bg-transparent font-semibold text-[#0d253f] hover:bg-[#4cc9f0]/20 hover:text-[#0d253f]"
                >
                  Fill
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
