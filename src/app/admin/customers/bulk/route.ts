import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const { ids } = await request.json();

    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json(
        { error: "ids must be a non-empty array" },
        { status: 400 },
      );
    }

    // TODO: Replace with your DB bulk delete
    // await db.customer.deleteMany({ where: { id: { in: ids } } });

    return NextResponse.json({ message: `${ids.length} customers deleted` });
  } catch (err) {
    console.error("POST /api/admin/customers/bulk error:", err);
    return NextResponse.json(
      { error: "Failed to bulk delete" },
      { status: 500 },
    );
  }
}
