import * as z from "zod";

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // matches the Laravel rule (2 MB)
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Validates the chosen image file (jpg/png/webp, max 2 MB). Returns an error message or null. */
export function imageError(file: File): string | null {
  if (!IMAGE_TYPES.includes(file.type)) return "Only .jpg, .png and .webp images are supported";
  if (file.size > MAX_IMAGE_BYTES) return "Image must be 2 MB or smaller";

  return null;
}

/**
 * Form values are strings (inputs), the schema validates and converts them.
 * `category_id` is "" for "no category".
 */
export const productFormSchema = z.object({
  name: z.string().trim().min(1, "Product name is required").max(255, "Name is too long"),
  description: z.string().max(1000, "Description is too long"),
  price: z
    .string()
    .min(1, "Price is required")
    .refine((v) => Number.isFinite(Number(v)) && Number(v) >= 0.01, "Price must be at least 0.01")
    .refine((v) => Number(v) <= 9_999_999, "Price is too large"),
  stock_quantity: z
    .string()
    .min(1, "Stock is required")
    .refine((v) => /^\d+$/.test(v), "Stock must be a whole number, 0 or more"),
  category_id: z.string(),
  image: z
    .custom<File | null>((v) => v === null || v instanceof File)
    .refine((file) => file === null || imageError(file) === null, {
      message: "Image must be a .jpg, .png or .webp up to 2 MB",
    }),
});

export type ProductFormValues = z.infer<typeof productFormSchema>;
