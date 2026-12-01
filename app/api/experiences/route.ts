import { NextResponse } from "next/server";
import {
  MAX_IMAGE_BYTES,
  MAX_VIDEO_BYTES,
  MAX_VIDEO_DURATION_SECONDS,
  MIN_IMAGE_SHORT_SIDE,
  normalizeImageExt,
  validateTitle,
} from "@/lib/experiences";
import {
  createSignedUploadUrlsForExperience,
  requireApiUser,
} from "@/lib/experience-server";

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

  const titleCheck = validateTitle(body.title);
  if (!titleCheck.ok) {
    return NextResponse.json({ error: titleCheck.error }, { status: 400 });
  }

  const imageExt =
    body.imageExt !== undefined
      ? normalizeImageExt(body.imageExt)
      : "jpg";
  if (!imageExt) {
    return NextResponse.json(
      { error: "Image must be a JPG or PNG file." },
      { status: 400 },
    );
  }

  if (typeof body.imageSize === "number") {
    if (body.imageSize <= 0 || body.imageSize > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        { error: "Image must be 5 MB or smaller." },
        { status: 400 },
      );
    }
  }

  if (
    typeof body.imageWidth === "number" &&
    typeof body.imageHeight === "number"
  ) {
    const shortSide = Math.min(body.imageWidth, body.imageHeight);
    if (!Number.isFinite(shortSide) || shortSide < MIN_IMAGE_SHORT_SIDE) {
      return NextResponse.json(
        { error: "Image short side must be at least 800 px." },
        { status: 400 },
      );
    }
  }

  if (typeof body.videoSize === "number") {
    if (body.videoSize <= 0 || body.videoSize > MAX_VIDEO_BYTES) {
      return NextResponse.json(
        { error: "Video must be 30 MB or smaller." },
        { status: 400 },
      );
    }
  }

  if (typeof body.videoDuration === "number") {
    if (
      !Number.isFinite(body.videoDuration) ||
      body.videoDuration <= 0 ||
      body.videoDuration > MAX_VIDEO_DURATION_SECONDS
    ) {
      return NextResponse.json(
        { error: "Video must be 60 seconds or shorter." },
        { status: 400 },
      );
    }
  }

  const { supabase, user } = auth;

  const { data: experience, error: insertError } = await supabase
    .from("experiences")
    .insert({
      title: titleCheck.title,
    })
    .select("id")
    .single();

  if (insertError || !experience) {
    const msg = insertError?.message ?? "";
    if (msg.includes("UPLOAD_LIMIT_REACHED")) {
      return NextResponse.json(
        {
          code: "UPLOAD_LIMIT_REACHED",
          error:
            "You've reached your plan's experience limit. Upgrade your plan or delete an existing experience.",
        },
        { status: 403 },
      );
    }
    console.error("POST /api/experiences insert failed:", {
      code: insertError?.code,
      message: insertError?.message,
      details: insertError?.details,
      hint: insertError?.hint,
    });
    return NextResponse.json(
      {
        error:
          process.env.NODE_ENV === "development" && msg
            ? `Could not create experience: ${msg}`
            : "Could not create experience. Please try again.",
      },
      { status: 400 },
    );
  }

  try {
    const uploads = await createSignedUploadUrlsForExperience(
      user.id,
      experience.id,
      imageExt,
    );

    return NextResponse.json(
      {
        id: experience.id,
        imageExt,
        uploads,
      },
      { status: 201 },
    );
  } catch (err) {
    // Clean up the pending row if signed URL creation fails so the slot isn't wasted.
    await supabase.from("experiences").delete().eq("id", experience.id);

    console.error("Failed to create signed upload URLs:", err);
    return NextResponse.json(
      { error: "Could not prepare file uploads. Please try again." },
      { status: 500 },
    );
  }
}
