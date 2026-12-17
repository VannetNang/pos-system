import { redirect } from "next/navigation";

/** The dashboard lives at /admin now; this keeps old links working. */
export default function LegacyDashboardRedirect() {
  redirect("/admin");
}
