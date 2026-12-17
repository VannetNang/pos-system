import * as z from "zod";

const nameField = z.string().trim().min(2, "Name must be at least 2 characters").max(255);
const emailField = z
  .string()
  .trim()
  .min(1, "Email is required")
  .pipe(z.email("Enter a valid email address"));
const passwordField = z.string().min(8, "Password must be at least 8 characters");

export const createStaffSchema = z
  .object({
    name: nameField,
    email: emailField,
    role: z.enum(["staff", "admin"]),
    password: passwordField,
    password_confirmation: z.string().min(1, "Confirm the password"),
  })
  .refine((v) => v.password === v.password_confirmation, {
    path: ["password_confirmation"],
    message: "Passwords do not match",
  });

export type CreateStaffValues = z.infer<typeof createStaffSchema>;

export const editStaffSchema = z.object({
  name: nameField,
  email: emailField,
  role: z.enum(["staff", "admin"]),
  is_active: z.boolean(),
});

export type EditStaffValues = z.infer<typeof editStaffSchema>;

export const resetPasswordSchema = z
  .object({
    password: passwordField,
    password_confirmation: z.string().min(1, "Confirm the password"),
  })
  .refine((v) => v.password === v.password_confirmation, {
    path: ["password_confirmation"],
    message: "Passwords do not match",
  });

export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;
