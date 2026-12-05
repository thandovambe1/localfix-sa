import { NextRequest } from "next/server";
import type { Customer } from "@/lib/types";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const q = params.get("q") ?? "";
    const status = params.get("status") ?? "";

    // TODO: Replace with your DB query (no pagination — export all matching)
    const customers: Customer[] = []; // ← replace

    // Build CSV
    const header = "ID,Name,Email,Phone,Status,Created At";
    const rows = customers.map(
      (c) =>
        `${c.id},"${c.name}","${c.email}","${c.phone}",${c.status},${c.createdAt}`,
    );
    const csv = [header, ...rows].join("\n");

    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="customers-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  } catch (err) {
    console.error("GET /api/admin/customers/export error:", err);
    return Response.json(
      { error: "Export failed" },
      { status: 500 },
    );
  }
}
