export type Role = "admin" | "staff";

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  is_active: boolean;
  /** only present on the admin staff list (GET /users) */
  completed_orders_count?: number;
  completed_revenue?: number;
  created_at: string;
  updated_at: string;
}

/** What we keep in the encrypted session cookie. */
export type SessionUser = Pick<User, "id" | "name" | "email" | "role">;

export interface Session {
  /** Laravel Sanctum bearer token. Never sent to the browser. */
  token: string;
  user: SessionUser;
}
