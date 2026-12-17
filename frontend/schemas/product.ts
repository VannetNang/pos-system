import * as z from "zod";

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // matches the Laravel rule (2 MB)
const IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

const priceField = z.preprocess(
  (val) => (val === "" ? undefined : val),
  z.coerce
    .number({ error: "Price must be a number" })
    .min(0.01, "Price must be at least 0.01"),
);

const stockField = z.preprocess(
  (val) => (val === "" ? undefined : val),
  z.coerce
    .number({ error: "Stock must be a number" })
    .int("Stock must be a whole number")
    .min(0, "Stock cannot be negative"),
);

const nameField = z
  .string()
  .min(1, "Product name is required")
  .max(255, "Name is too long");

const descriptionField = z.string().max(1000, "Description is too long");

const imageChecks = (file: File) =>
  file.size <= MAX_IMAGE_BYTES && IMAGE_TYPES.includes(file.type);

export const addProductSchema = z.object({
  name: nameField,
  description: descriptionField,
  price: priceField,
  stock_quantity: stockField,
  image_url: z
    .instanceof(File)
    .refine((file) => file.size > 0, "Product image is required")
    .refine((file) => file.size <= MAX_IMAGE_BYTES, "Image must be 2 MB or smaller")
    .refine(
      (file) => file.size === 0 || IMAGE_TYPES.includes(file.type),
      "Only .jpg, .png, and .webp formats are supported",
    ),
});

export const editProductSchema = z.object({
  id: z.string().min(1, "Product id is required"),
  name: nameField,
  description: descriptionField,
  price: priceField,
  stock_quantity: stockField,
  /** A new image is optional on edit; an empty file input means "keep the current one". */
  image_url: z
    .custom<File | null | undefined>(
      (value) => value === null || value === undefined || value instanceof File,
    )
    .transform((file) => (file && file.size > 0 ? file : undefined))
    .refine((file) => !file || imageChecks(file), "Image must be a .jpg, .png or .webp up to 2 MB"),
});
