import * as z from "zod";

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Category name is required").max(100, "Name is too long"),
});

export type CategoryValues = z.infer<typeof categorySchema>;
