import Link from "next/link";
import { Compass, Home } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-svh items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-md space-y-4 rounded-2xl border-2 border-slate-200 bg-white p-8 text-center shadow-lg">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-700">
          <Compass className="size-8" aria-hidden />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-bold uppercase tracking-widest text-slate-500">404</p>
          <h1 className="text-xl font-bold text-slate-900">Page not found</h1>
          <p className="text-sm text-slate-600">That page does not exist or was moved.</p>
        </div>
        <Button asChild className="h-12 bg-slate-900 px-6 font-semibold text-white hover:bg-slate-800">
          <Link href="/">
            <Home className="size-4" aria-hidden /> Back to the app
          </Link>
        </Button>
      </div>
    </main>
  );
}
