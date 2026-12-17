import { CartHydrator } from "@/components/pos/cart-hydrator";
import { PosHeader } from "@/components/pos/pos-header";
import { verifySession } from "@/lib/dal";

export default async function PosLayout({ children }: { children: React.ReactNode }) {
  // Cookie decrypt only (no network). Redirects to /login without a session.
  const { user } = await verifySession();

  return (
    <div className="flex min-h-svh flex-col bg-slate-100">
      <CartHydrator />
      <PosHeader user={user} />
      <div className="flex-1">{children}</div>
    </div>
  );
}
