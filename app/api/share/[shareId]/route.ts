import { NextResponse } from "next/server";
import { STORAGE_BUCKETS } from "@/lib/experiences";
import { createServiceClient } from "@/utils/supabase/service";

const SHARE_URL_TTL_SECONDS = 3600;

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
};

type RouteContext = {
  params: Promise<{ shareId: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { shareId } = await context.params;
  const trimmedShareId = typeof shareId === "string" ? shareId.trim() : "";

  if (!trimmedShareId) {
    return NextResponse.json(
      { state: "not_found" },
      { status: 404, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const service = createServiceClient();

    const { data: exp, error } = await service
      .from("experiences")
      .select("id, is_open, mind_path, video_path, video_width, video_height")
      .eq("share_id", trimmedShareId)
      .eq("status", "ready")
      .maybeSingle();

    if (error) {
      console.error("GET /api/share/[shareId] query error:", error);
      return NextResponse.json(
        { error: "Could not load shared experience." },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    if (!exp) {
      return NextResponse.json(
        { state: "not_found" },
        { status: 404, headers: NO_STORE_HEADERS },
      );
    }

    if (exp.is_open !== true) {
      return NextResponse.json(
        { state: "closed" },
        { status: 200, headers: NO_STORE_HEADERS },
      );
    }

    if (!exp.mind_path || !exp.video_path) {
      return NextResponse.json(
        { state: "not_found" },
        { status: 404, headers: NO_STORE_HEADERS },
      );
    }

    const [trackingRes, videoRes] = await Promise.all([
      service.storage
        .from(STORAGE_BUCKETS.tracking)
        .createSignedUrl(exp.mind_path, SHARE_URL_TTL_SECONDS),
      service.storage
        .from(STORAGE_BUCKETS.videos)
        .createSignedUrl(exp.video_path, SHARE_URL_TTL_SECONDS),
    ]);

    if (
      trackingRes.error ||
      !trackingRes.data?.signedUrl ||
      videoRes.error ||
      !videoRes.data?.signedUrl
    ) {
      console.error("GET /api/share/[shareId] signing error:", {
        trackingError: trackingRes.error,
        videoError: videoRes.error,
      });
      return NextResponse.json(
        { error: "Could not prepare AR assets." },
        { status: 500, headers: NO_STORE_HEADERS },
      );
    }

    return NextResponse.json(
      {
        state: "open",
        trackingUrl: trackingRes.data.signedUrl,
        videoUrl: videoRes.data.signedUrl,
        width: exp.video_width,
        height: exp.video_height,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    console.error("GET /api/share/[shareId] error:", err);
    return NextResponse.json(
      { error: "Could not load shared experience." },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }
}
