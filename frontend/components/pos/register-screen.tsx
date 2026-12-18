"use client";

import { useCallback, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CartPanel } from "@/components/pos/cart-panel";
import { CashCheckoutModal } from "@/components/pos/cash-checkout-modal";
import { KhqrCheckoutModal } from "@/components/pos/khqr-checkout-modal";
import { PosShortcuts } from "@/components/pos/pos-shortcuts";
import { ProductCatalog } from "@/components/pos/product-catalog";
import { ReceiptModal } from "@/components/pos/receipt-modal";
import type { Order } from "@/types/order";

type Payment = "cash" | "qr" | null;

export function RegisterScreen() {
  const queryClient = useQueryClient();
  const [payment, setPayment] = useState<Payment>(null);
  const [receipt, setReceipt] = useState<Order | null>(null);

  const handlePaid = useCallback(
    (order: Order) => {
      setPayment(null);
      setReceipt(order);

      // Stock changed and the shift numbers moved: refresh what depends on them.
      void queryClient.invalidateQueries({ queryKey: ["products"] });
      void queryClient.invalidateQueries({ queryKey: ["daily-summary"] });
      void queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
    [queryClient],
  );

  const closePayment = useCallback(() => {
    setPayment(null);
    // The cart may have been adjusted after a stock conflict: show fresh stock.
    void queryClient.invalidateQueries({ queryKey: ["products"] });
  }, [queryClient]);

  return (
    <div className="pos-register font-outfit bg-pos-canvas text-pos-ink lg:flex lg:h-[calc(100dvh-66px)] lg:flex-col lg:overflow-hidden">
      <div className="flex min-h-0 flex-col gap-4 p-3 sm:p-4 lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-[7fr_minmax(320px,3fr)] lg:gap-5 lg:overflow-hidden lg:px-6 lg:py-5">
        <PosShortcuts />
        <ProductCatalog />
        <CartPanel onPayCash={() => setPayment("cash")} onPayQr={() => setPayment("qr")} />

        {payment === "cash" ? (
          <CashCheckoutModal onClose={closePayment} onPaid={handlePaid} />
        ) : null}
        {payment === "qr" ? <KhqrCheckoutModal onClose={closePayment} onPaid={handlePaid} /> : null}

        <ReceiptModal order={receipt} onClose={() => setReceipt(null)} />
      </div>
    </div>
  );
}
