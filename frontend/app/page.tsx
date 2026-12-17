import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { homePathFor } from "@/lib/dal";

/** The proxy normally redirects "/" first; this is the fallback. */
export default async function RootPage() {
  const session = await getSession();

  redirect(session ? homePathFor(session.user.role) : "/login");
}
