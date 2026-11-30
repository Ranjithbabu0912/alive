import { NextResponse } from "next/server";
import { STORAGE_BUCKETS } from "@/lib/experiences";
import { requireApiUser } from "@/lib/experience-server";
import { createServiceClient } from "@/utils/supabase/service";
import {
  arraysEqual,
  loadReadyExperiences,
  SIGNED_SCAN_TTL_SECONDS,
} from "@/lib/scan-server";

export async function GET() {
  const auth = await requireApiUser();
  if (!auth.ok) {
    return auth.response;
  }

  const { supabase, user } = auth;
  const { experiences, ids, error: expError } = await loadReadyExperiences(
    supabase,
    user.id,
  );

  if (expError) {
    console.error("GET /api/scan/data experiences error:", expError);
    return NextResponse.json(
      { error: "Could not load your experiences." },
      { status: 500 },
    );
  }

  if (ids.length === 0) {
    return NextResponse.json({ state: "empty" });
  }

  const { data: trackingRow, error: trackingError } = await supabase
    .from("user_tracking")
    .select("user_id, experience_ids, mind_path, updated_at")
    .eq("user_id", user.id)
    .maybeSingle();

  if (trackingError) {
    console.error("GET /api/scan/data user_tracking error:", trackingError);
    return NextResponse.json(
      { error: "Could not load scanner state." },
      { status: 500 },
    );
  }

  try {
    const service = createServiceClient();

    if (
      trackingRow &&
      typeof trackingRow.mind_path === "string" &&
      trackingRow.mind_path.length > 0 &&
      arraysEqual(trackingRow.experience_ids, ids)
    ) {
      const [trackingRes, videoResults] = await Promise.all([
        service.storage
          .from(STORAGE_BUCKETS.tracking)
          .createSignedUrl(trackingRow.mind_path, SIGNED_SCAN_TTL_SECONDS),
        Promise.all(
          experiences.map(async (exp) => {
            if (!exp.video_path) {
              return { signedUrl: null, error: new Error("Missing video path") };
            }
            const res = await service.storage
              .from(STORAGE_BUCKETS.videos)
              .createSignedUrl(exp.video_path, SIGNED_SCAN_TTL_SECONDS);
            return {
              signedUrl: res.data?.signedUrl ?? null,
              error: res.error,
            };
          }),
        ),
      ]);

      const allVideosSigned = videoResults.every((r) => Boolean(r.signedUrl));

      if (trackingRes.data?.signedUrl && allVideosSigned) {
        return NextResponse.json({
          state: "ready",
          trackingUrl: trackingRes.data.signedUrl,
          items: experiences.map((exp, idx) => ({
            id: exp.id,
            title: exp.title,
            videoUrl: videoResults[idx].signedUrl,
            width: exp.video_width,
            height: exp.video_height,
          })),
        });
      }
    }

    const imageResults = await Promise.all(
      experiences.map(async (exp) => {
        if (!exp.image_path) {
          throw new Error(`Experience ${exp.id} is missing image_path.`);
        }
        const res = await service.storage
          .from(STORAGE_BUCKETS.images)
          .createSignedUrl(exp.image_path, SIGNED_SCAN_TTL_SECONDS);
        if (res.error || !res.data?.signedUrl) {
          throw new Error(
            res.error?.message ?? `Could not sign image for ${exp.id}.`,
          );
        }
        return res.data.signedUrl;
      }),
    );

    return NextResponse.json({
      state: "rebuild",
      imageUrls: imageResults,
      ids,
    });
  } catch (err) {
    console.error("GET /api/scan/data signing error:", err);
    return NextResponse.json(
      { error: "Could not prepare scanner files. Please try again." },
      { status: 500 },
    );
  }
}
