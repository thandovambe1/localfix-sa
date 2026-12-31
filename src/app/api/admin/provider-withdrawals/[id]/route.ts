import { canProcessPayouts, getAdminSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * Provider withdrawal processing is not enabled yet: the provider_withdrawals
 * table and its wallet movement helper do not exist in this codebase, so this
 * endpoint only performs the admin/role checks and reports that it is disabled.
 * It does not touch the database, schema or wallet ledger.
 */
export async function PATCH(_request: Request, _context: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session) return Response.json({ error: "Not authenticated" }, { status: 401 });
  if (!canProcessPayouts(session.role)) {
    return Response.json({ error: "Your role cannot process provider withdrawals" }, { status: 403 });
  }
  return Response.json({ error: "Provider withdrawal processing is not enabled yet." }, { status: 501 });
}
