
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default function LegacyCustomerPage(): never {
  redirect("/admin/customers");
}
