import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/experience-server";
import { computePackQuote, QuoteValidationError } from "@/lib/plan-server";

export async function GET(request: Request) {
  const auth = await requireApiUser();
  if (!auth.ok) {
    return auth.response;
  }

  const { searchParams } = new URL(request.url);
  const packId = searchParams.get("pack");

  if (!packId || !packId.trim()) {
    return NextResponse.json(
      { error: "Missing pack parameter." },
      { status: 400 },
    );
  }

  try {
    const quote = await computePackQuote(packId, auth.user.id, auth.supabase);
    return NextResponse.json(quote);
  } catch (err) {
    if (err instanceof QuoteValidationError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("GET /api/billing/quote failed:", err);
    return NextResponse.json(
      { error: "Could not calculate pack quote." },
      { status: 500 },
    );
  }
}
