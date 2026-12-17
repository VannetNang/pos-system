"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/dal";
import { apiFetch } from "@/lib/api/server";
import { toActionResult, type ActionResult } from "@/lib/api/action-result";

export async function deleteProductForm(
  _: unknown,
  formData: FormData,
): Promise<ActionResult> {
  await requireAdmin();

  const id = Number(formData.get("id"));

  if (!Number.isInteger(id) || id <= 0) {
    return { success: false, message: "Invalid product." };
  }

  try {
    await apiFetch(`products/${id}`, { method: "DELETE" });
  } catch (error) {
    return toActionResult(error);
  }

  revalidatePath("/admin/products");

  return { success: true };
}
