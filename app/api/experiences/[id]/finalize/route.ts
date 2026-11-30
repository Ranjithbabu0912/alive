import { NextResponse } from "next/server";
import {
  buildExperiencePaths,
  isValidUuid,
  MAX_IMAGE_BYTES,
  MAX_VIDEO_BYTES,
  normalizeImageExt,
  STORAGE_BUCKETS,
  verifyRowOwnership,
} from "@/lib/experiences";
import { requireApiUser } from "@/lib/experience-server";
import { createServiceClient } from "@/utils/supabase/service";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  const auth = await requireApiUser();
  if (!auth.ok) {
    return auth.response;
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid id." }, { status: 400 });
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

  const imageExt = normalizeImageExt(body.imageExt);
  if (!imageExt) {
    return NextResponse.json(
      { error: "Image must be a JPG or PNG file." },
      { status: 400 },
    );
  }

  const videoWidth = Number(body.videoWidth);
  const videoHeight = Number(body.videoHeight);
  if (
    !Number.isFinite(videoWidth) ||
    videoWidth <= 0 ||
    !Number.isFinite(videoHeight) ||
    videoHeight <= 0
  ) {
    return NextResponse.json(
      { error: "Invalid video dimensions." },
      { status: 400 },
    );
  }

  const { supabase, user } = auth;

  const { data: existing, error: fetchError } = await supabase
    .from("experiences")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (fetchError) {
    console.error("POST /api/experiences/[id]/finalize fetch error:", fetchError);
    return NextResponse.json(
      { error: "Could not load experience." },
      { status: 500 },
    );
  }

  if (
    !existing ||
    !verifyRowOwnership(existing as Record<string, unknown>, user.id)
  ) {
    return NextResponse.json(
      { error: "Experience not found." },
      { status: 404 },
    );
  }

  const paths = buildExperiencePaths(user.id, id, imageExt);

  try {
    const service = createServiceClient();

    const [imageList, videoList, mindList] = await Promise.all([
      service.storage
        .from(STORAGE_BUCKETS.images)
        .list(paths.prefix, { limit: 20 }),
      service.storage
        .from(STORAGE_BUCKETS.videos)
        .list(paths.prefix, { limit: 20 }),
      service.storage
        .from(STORAGE_BUCKETS.tracking)
        .list(paths.prefix, { limit: 20 }),
    ]);

    if (imageList.error || videoList.error || mindList.error) {
      return NextResponse.json(
        { error: "Could not verify uploaded files. Please try again." },
        { status: 500 },
      );
    }

    const imageFileName = `image.${imageExt}`;
    const imageFile = imageList.data.find((f) => f.name === imageFileName);
    const videoFile = videoList.data.find((f) => f.name === "video.mp4");
    const mindFile = mindList.data.find((f) => f.name === "target.mind");

    if (!imageFile || !videoFile || !mindFile) {
      return NextResponse.json(
        {
          error:
            "One or more uploaded files are missing in storage. Please retry the upload.",
        },
        { status: 400 },
      );
    }

    const imageSize = Number(imageFile.metadata?.size ?? 0);
    const videoSize = Number(videoFile.metadata?.size ?? 0);
    const mindSize = Number(mindFile.metadata?.size ?? 0);

    if (imageSize <= 0 || imageSize > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        { error: "Uploaded image exceeds the 5 MB limit." },
        { status: 400 },
      );
    }

    if (videoSize <= 0 || videoSize > MAX_VIDEO_BYTES) {
      return NextResponse.json(
        { error: "Uploaded video exceeds the 30 MB limit." },
        { status: 400 },
      );
    }

    if (mindSize <= 0) {
      return NextResponse.json(
        { error: "Compiled tracking file is empty. Please retry." },
        { status: 400 },
      );
    }

    const imageMime = imageFile.metadata?.mimetype;
    if (
      typeof imageMime === "string" &&
      imageMime !== "image/jpeg" &&
      imageMime !== "image/png"
    ) {
      return NextResponse.json(
        { error: "Uploaded image must be JPG or PNG." },
        { status: 400 },
      );
    }

    const videoMime = videoFile.metadata?.mimetype;
    if (typeof videoMime === "string" && videoMime !== "video/mp4") {
      return NextResponse.json(
        { error: "Uploaded video must be MP4." },
        { status: 400 },
      );
    }
  } catch (err) {
    console.error("Finalize storage verification failed:", err);
    return NextResponse.json(
      { error: "Could not verify uploaded files. Please try again." },
      { status: 500 },
    );
  }

  const { data: updated, error: updateError } = await supabase
    .from("experiences")
    .update({
      image_path: paths.imagePath,
      video_path: paths.videoPath,
      mind_path: paths.mindPath,
      video_width: Math.round(videoWidth),
      video_height: Math.round(videoHeight),
      status: "ready",
    })
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (updateError) {
    console.error("POST /api/experiences/[id]/finalize update error:", updateError);
    return NextResponse.json(
      { error: "Could not finish saving your experience. Please try again." },
      { status: 500 },
    );
  }

  if (!updated) {
    return NextResponse.json(
      { error: "Experience not found." },
      { status: 404 },
    );
  }

  return NextResponse.json({ experience: updated });
}
