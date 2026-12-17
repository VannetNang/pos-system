import * as z from "zod";

/** Cart payload sent to quote / cash / KHQR checkout. Prices are never sent. */
export const checkoutItemSchema = z.object({
  product_id: z.number().int().positive(),
  quantity: z.number().int().min(1, "Quantity must be at least 1"),
});

export const checkoutItemsSchema = z.array(checkoutItemSchema).min(1, "Cart is empty");

/** Cash tendered must be a positive amount that covers the total (in USD). */
export function cashTenderedSchema(totalUsd: number) {
  return z.object({
    cash_tendered: z
      .number({ error: "Enter the cash amount" })
      .finite("Enter a valid amount")
      .min(totalUsd, "Cash is less than the total due")
      .max(100000, "Amount is too large"),
  });
}
