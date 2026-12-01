import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/experience-server";
import { getCapacity } from "@/lib/plan-server";

export async function GET() {
  const auth = await requireApiUser();
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const capacity = await getCapacity(auth.user.id, auth.supabase);
    return NextResponse.json(capacity);
  } catch (err) {
    console.error("GET /api/me/plan failed:", err);
    return NextResponse.json(
      { error: "Could not load your capacity details." },
      { status: 500 },
    );
  }
}
