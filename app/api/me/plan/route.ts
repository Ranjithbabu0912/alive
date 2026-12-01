import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/experience-server";
import { getPlanSummaryForUser } from "@/lib/plan-server";

export async function GET() {
  const auth = await requireApiUser();
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const plan = await getPlanSummaryForUser(auth.supabase, auth.user.id);
    return NextResponse.json(plan);
  } catch (err) {
    console.error("GET /api/me/plan failed:", err);
    return NextResponse.json(
      { error: "Could not load your plan details." },
      { status: 500 },
    );
  }
}
