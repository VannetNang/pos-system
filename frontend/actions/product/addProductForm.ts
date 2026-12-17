"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/dal";
import { apiFetch } from "@/lib/api/server";
import { toActionResult, type ActionResult } from "@/lib/api/action-result";
import { addProductSchema } from "@/schemas/product";

export async function addProductForm(
  _: unknown,
  formData: FormData,
): Promise<ActionResult> {
  await requireAdmin();

  const raw = {
    name: formData.get("name"),
    description: formData.get("description"),
    price: formData.get("price"),
    stock_quantity: formData.get("stock_quantity"),
    image_url: formData.get("image_url"),
  };
  const validated = addProductSchema.safeParse(raw);

  if (!validated.success) {
    return {
      success: false,
      errors: z.flattenError(validated.error).fieldErrors,
      message: "Invalid input. Please check the highlighted fields.",
      inputs: {
        name: raw.name,
        description: raw.description,
        price: raw.price,
        stock_quantity: raw.stock_quantity,
      },
    };
  }

  const body = new FormData();
  body.append("name", validated.data.name);
  body.append("description", validated.data.description);
  body.append("price", String(validated.data.price));
  body.append("stock_quantity", String(validated.data.stock_quantity));
  body.append("image_url", validated.data.image_url);

  try {
    await apiFetch("products", { method: "POST", body });
  } catch (error) {
    return toActionResult(error);
  }

  revalidatePath("/admin/products");

  return { success: true };
}
