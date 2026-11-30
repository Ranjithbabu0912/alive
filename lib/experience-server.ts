import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { createServiceClient } from "@/utils/supabase/service";
import {
  buildExperiencePaths,
  STORAGE_BUCKETS,
  type ExperienceRow,
  type ImageExt,
} from "@/lib/experiences";

export async function requireApiUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Please log in to continue." },
        { status: 401 },
      ),
    };
  }

  return { ok: true as const, supabase, user };
}

export async function createSignedUploadUrlsForExperience(
  userId: string,
  experienceId: string,
  imageExt: ImageExt,
) {
  const service = createServiceClient();
  const paths = buildExperiencePaths(userId, experienceId, imageExt);

  const [imageRes, videoRes, mindRes] = await Promise.all([
    service.storage
      .from(STORAGE_BUCKETS.images)
      .createSignedUploadUrl(paths.imagePath, { upsert: true }),
    service.storage
      .from(STORAGE_BUCKETS.videos)
      .createSignedUploadUrl(paths.videoPath, { upsert: true }),
    service.storage
      .from(STORAGE_BUCKETS.tracking)
      .createSignedUploadUrl(paths.mindPath, { upsert: true }),
  ]);

  if (imageRes.error || videoRes.error || mindRes.error) {
    throw new Error(
      imageRes.error?.message ??
        videoRes.error?.message ??
        mindRes.error?.message ??
        "Failed to generate upload URLs.",
    );
  }

  return {
    image: {
      bucket: STORAGE_BUCKETS.images,
      ...imageRes.data,
    },
    video: {
      bucket: STORAGE_BUCKETS.videos,
      ...videoRes.data,
    },
    mind: {
      bucket: STORAGE_BUCKETS.tracking,
      ...mindRes.data,
    },
  };
}

export async function removeExperienceFiles(
  userId: string,
  experience: Pick<
    ExperienceRow,
    "id" | "image_path" | "video_path" | "mind_path"
  >,
) {
  const service = createServiceClient();
  const prefix = `${userId}/${experience.id}`;

  const removeFromBucket = async (
    bucket: string,
    knownPath: string | null,
    fallbackCandidates: string[],
  ) => {
    const pathsToRemove = new Set<string>(fallbackCandidates);
    if (knownPath) {
      pathsToRemove.add(knownPath);
    }

    const { data: listed } = await service.storage
      .from(bucket)
      .list(prefix, { limit: 20 });

    if (listed) {
      for (const item of listed) {
        if (item.name && item.id !== null) {
          pathsToRemove.add(`${prefix}/${item.name}`);
        }
      }
    }

    if (pathsToRemove.size === 0) {
      return;
    }

    const { error } = await service.storage
      .from(bucket)
      .remove(Array.from(pathsToRemove));

    if (error) {
      throw new Error(`Failed to remove files from ${bucket}: ${error.message}`);
    }
  };

  await Promise.all([
    removeFromBucket(STORAGE_BUCKETS.images, experience.image_path, [
      `${prefix}/image.jpg`,
      `${prefix}/image.png`,
    ]),
    removeFromBucket(STORAGE_BUCKETS.videos, experience.video_path, [
      `${prefix}/video.mp4`,
    ]),
    removeFromBucket(STORAGE_BUCKETS.tracking, experience.mind_path, [
      `${prefix}/target.mind`,
    ]),
  ]);
}
