import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createServiceClient } from "@/utils/supabase/service";

const MAX_REASON_LENGTH = 500;
const REPORT_THANKS_MESSAGE = "Thanks, we'll review it.";

type RouteContext = {
  params: Promise<{ shareId: string }>;
};

function getClientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) {
      return firstIp;
    }
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }
  return "unknown";
}

export async function POST(request: Request, context: RouteContext) {
  const { shareId } = await context.params;
  const trimmedShareId = typeof shareId === "string" ? shareId.trim() : "";

  let reason: string | null = null;
  try {
    const text = await request.text();
    if (text.trim().length > 0) {
      const parsed = JSON.parse(text) as Record<string, unknown>;
      if (parsed && typeof parsed.reason === "string") {
        const trimmedReason = parsed.reason.trim();
        if (trimmedReason.length > MAX_REASON_LENGTH) {
          return NextResponse.json(
            {
              error: `Reason must be ${MAX_REASON_LENGTH} characters or fewer.`,
            },
            { status: 400 },
          );
        }
        reason = trimmedReason.length > 0 ? trimmedReason : null;
      }
    }
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 },
    );
  }

  const salt = process.env.REPORT_SALT;
  if (!salt) {
    console.error("REPORT_SALT is not configured.");
    return NextResponse.json(
      { error: "Reporting is temporarily unavailable." },
      { status: 500 },
    );
  }

  if (!trimmedShareId) {
    return NextResponse.json({ message: REPORT_THANKS_MESSAGE });
  }

  try {
    const service = createServiceClient();

    const { data: exp } = await service
      .from("experiences")
      .select("id")
      .eq("share_id", trimmedShareId)
      .eq("status", "ready")
      .maybeSingle();

    if (!exp) {
      return NextResponse.json({ message: REPORT_THANKS_MESSAGE });
    }

    const clientIp = getClientIp(request);
    const reporterHash = createHash("sha256")
      .update(`${clientIp}:${salt}`)
      .digest("hex");

    const { error: insertError } = await service.from("reports").insert({
      experience_id: exp.id,
      reporter_hash: reporterHash,
      reason,
    });

    if (insertError && insertError.code !== "23505") {
      console.error("POST /api/share/[shareId]/report insert error:", insertError);
    }

    return NextResponse.json({ message: REPORT_THANKS_MESSAGE });
  } catch (err) {
    console.error("POST /api/share/[shareId]/report error:", err);
    return NextResponse.json(
      { error: "Could not submit report. Please try again." },
      { status: 500 },
    );
  }
}
