"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/dal";
import { apiFetch } from "@/lib/api/server";
import { toActionResult, type ActionResult } from "@/lib/api/action-result";
import { editProductSchema } from "@/schemas/product";

export async function editProductForm(
  _: unknown,
  formData: FormData,
): Promise<ActionResult> {
  await requireAdmin();

  const validated = editProductSchema.safeParse({
    id: formData.get("id"),
    name: formData.get("name"),
    description: formData.get("description"),
    price: formData.get("price"),
    stock_quantity: formData.get("stock_quantity"),
    image_url: formData.get("image_url"),
  });

  if (!validated.success) {
    return {
      success: false,
      errors: z.flattenError(validated.error).fieldErrors,
      message: "Invalid input. Please check the highlighted fields.",
    };
  }

  const { id, image_url, ...fields } = validated.data;

  // PHP cannot read a multipart PUT, so the update is a POST with _method=PUT.
  const body = new FormData();
  body.append("_method", "PUT");
  body.append("name", fields.name);
  body.append("description", fields.description);
  body.append("price", String(fields.price));
  body.append("stock_quantity", String(fields.stock_quantity));
  if (image_url) body.append("image_url", image_url);

  try {
    await apiFetch(`products/${encodeURIComponent(id)}`, { method: "POST", body });
  } catch (error) {
    return toActionResult(error);
  }

  revalidatePath("/admin/products");

  return { success: true };
}
