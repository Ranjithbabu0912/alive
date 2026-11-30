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

  try {
    const service = createServiceClient();
    const combinedPath = getCombinedMindPath(user.id);
    const { data, error } = await service.storage
      .from(STORAGE_BUCKETS.tracking)
      .createSignedUploadUrl(combinedPath, { upsert: true });

    if (error || !data) {
      throw new Error(error?.message ?? "Failed to create upload URL.");
    }

    return NextResponse.json({
      path: data.path,
      token: data.token,
      signedUrl: data.signedUrl,
    });
  } catch (err) {
    console.error("POST /api/scan/tracking/start error:", err);
    return NextResponse.json(
      { error: "Could not prepare tracking upload." },
      { status: 500 },
    );
  }
}
