import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Legacy singular route. The customers console lives at /admin/customers. */
export default function LegacyCustomerPage(): never {
  redirect("/admin/customers");
}
