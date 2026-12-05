import { NextRequest, NextResponse } from "next/server";
import type { Customer, CustomersResponse, CustomerStatus } from "@/lib/types";

// ── Replace with your actual DB calls (Prisma, Drizzle, SQL, etc.) ──

const PAGE_SIZE = 20;

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const q = params.get("q") ?? "";
    const status = params.get("status") ?? "";
    const page = Math.max(1, parseInt(params.get("page") ?? "1", 10));

    // TODO: Replace with your DB query
    // const { customers, total } = await db.customer.findMany({
    //   where: {
    //     ...(q && {
    //       OR: [
    //         { name: { contains: q, mode: "insensitive" } },
    //         { email: { contains: q, mode: "insensitive" } },
    //         { phone: { contains: q } },
    //       ],
    //     }),
    //     ...(status && { status }),
    //   },
    //   skip: (page - 1) * PAGE_SIZE,
    //   take: PAGE_SIZE,
    //   orderBy: { createdAt: "desc" },
    // });

    // Placeholder
    const customers: Customer[] = []; // ← replace
    const total = 0; // ← replace

    const response: CustomersResponse = {
      customers,
      total,
      page,
      pageSize: PAGE_SIZE,
      totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    };

    return NextResponse.json(response);
  } catch (err) {
    console.error("GET /api/admin/customers error:", err);
    return NextResponse.json(
      { error: "Failed to fetch customers" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, email, phone } = body;

    if (!name || !email || !phone) {
      return NextResponse.json(
        { error: "Name, email, and phone are required" },
        { status: 400 },
      );
    }

    // TODO: Replace with your DB create
    // const customer = await db.customer.create({
    //   data: { name, email, phone, status: "active" },
    // });

    return NextResponse.json(
      { /* customer */ message: "Customer created" },
      { status: 201 },
    );
  } catch (err) {
    console.error("POST /api/admin/customers error:", err);
    return NextResponse.json(
      { error: "Failed to create customer" },
      { status: 500 },
    );
  }
}
