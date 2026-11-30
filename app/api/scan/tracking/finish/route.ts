import { NextResponse } from "next/server";
import { STORAGE_BUCKETS } from "@/lib/experiences";
import { requireApiUser } from "@/lib/experience-server";
import { createServiceClient } from "@/utils/supabase/service";
import {
  arraysEqual,
  getCombinedMindPath,
  loadReadyExperiences,
  parseIdsFromBody,
} from "@/lib/scan-server";

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if (!auth.ok) {
    return auth.response;
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 },
    );
  }

  const ids = parseIdsFromBody(body);
  if (!ids) {
    return NextResponse.json(
      { error: "Invalid experience list." },
      { status: 400 },
    );
  }

  const { supabase, user } = auth;
  const { ids: currentIds, error: expError } = await loadReadyExperiences(
    supabase,
    user.id,
  );

  if (expError) {
    return NextResponse.json(
      { error: "Could not verify your experiences." },
      { status: 500 },
    );
  }

  if (!arraysEqual(ids, currentIds)) {
    return NextResponse.json(
      {
        code: "EXPERIENCES_CHANGED",
        error: "Your library changed. Please refresh the scanner.",
      },
      { status: 409 },
    );
  }

  const combinedPath = getCombinedMindPath(user.id);

  try {
    const service = createServiceClient();
    const { data: files, error: listError } = await service.storage
      .from(STORAGE_BUCKETS.tracking)
      .list(user.id, { limit: 100 });

    if (listError) {
      return NextResponse.json(
        { error: "Could not verify uploaded tracking file." },
        { status: 500 },
      );
    }

    const combinedFile = files?.find((f) => f.name === "combined.mind");
    const fileSize = Number(combinedFile?.metadata?.size ?? 0);

    if (!combinedFile || fileSize <= 0) {
      return NextResponse.json(
        { error: "Combined tracking file is missing. Please retry." },
        { status: 400 },
      );
    }

    const { error: upsertError } = await service.from("user_tracking").upsert(
      {
        user_id: user.id,
        experience_ids: currentIds,
        mind_path: combinedPath,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );

    if (upsertError) {
      console.error("POST /api/scan/tracking/finish upsert error:", upsertError);
      return NextResponse.json(
        { error: "Could not save scanner tracking data." },
        { status: 500 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("POST /api/scan/tracking/finish error:", err);
    return NextResponse.json(
      { error: "Could not finish saving scanner tracking data." },
      { status: 500 },
    );
  }
}
