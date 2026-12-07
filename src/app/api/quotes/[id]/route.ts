import { and, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { jobs, quotes } from "@/db/schema";
import { getCustomerSession } from "@/lib/auth";
import { ready } from "@/lib/queries";

export const dynamic = "force-dynamic";

type DecisionResult =
  | { ok: true; status: "accepted" | "declined" }
  | { ok: false; status: number; error: string };

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await ready();

  const session = await getCustomerSession();

  if (!session) {
    return Response.json(
      { error: "Sign in to make a quote decision." },
      { status: 401 },
    );
  }

  const { id } = await params;
  const quoteId = Number(id);

  if (!Number.isSafeInteger(quoteId) || quoteId <= 0) {
    return Response.json(
      { error: "Invalid quote ID." },
      { status: 400 },
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    action?: unknown;
  };

  if (body.action !== "accept" && body.action !== "decline") {
    return Response.json(
      { error: 'Action must be "accept" or "decline".' },
      { status: 400 },
    );
  }

  const action = body.action;

  const result = await db.transaction(async (tx): Promise<DecisionResult> => {
    // Find the job first, then lock it before checking its current state.
    const [quoteLookup] = await tx
      .select({ jobId: quotes.jobId })
      .from(quotes)
      .where(eq(quotes.id, quoteId))
      .limit(1);

    if (!quoteLookup) {
      return { ok: false, status: 404, error: "Quote not found." };
    }

    const [job] = await tx
      .select()
      .from(jobs)
      .where(eq(jobs.id, quoteLookup.jobId))
      .for("update")
      .limit(1);

    if (!job) {
      return { ok: false, status: 404, error: "Job not found." };
    }

    const ownsJob =
      job.customerId === session.id ||
      job.customerEmail.toLowerCase() === session.email.toLowerCase();

    if (!ownsJob) {
      return {
        ok: false,
        status: 403,
        error: "You are not authorized to make a decision on this job.",
      };
    }

    const [quote] = await tx
      .select()
      .from(quotes)
      .where(and(eq(quotes.id, quoteId), eq(quotes.jobId, job.id)))
      .for("update")
      .limit(1);

    if (!quote) {
      return { ok: false, status: 404, error: "Quote not found." };
    }

    if (quote.status !== "submitted") {
      return {
        ok: false,
        status: 409,
        error: "Only submitted quotes can be accepted or declined.",
      };
    }

    if (!["open", "quoted"].includes(job.status)) {
      return {
        ok: false,
        status: 409,
        error: "This job is no longer open for quote decisions.",
      };
    }

    if (action === "decline") {
      await tx
        .update(quotes)
        .set({ status: "declined" })
        .where(eq(quotes.id, quote.id));

      return { ok: true, status: "declined" };
    }

    await tx
      .update(quotes)
      .set({ status: "accepted" })
      .where(eq(quotes.id, quote.id));

    await tx
      .update(quotes)
      .set({ status: "declined" })
      .where(
        and(
          eq(quotes.jobId, job.id),
          ne(quotes.id, quote.id),
          eq(quotes.status, "submitted"),
        ),
      );

    await tx
      .update(jobs)
      .set({ status: "accepted", acceptedQuoteId: quote.id })
      .where(eq(jobs.id, job.id));

    return { ok: true, status: "accepted" };
  });

  if (!result.ok) {
    return Response.json(
      { error: result.error },
      { status: result.status },
    );
  }

  return Response.json({ ok: true, status: result.status });
}
