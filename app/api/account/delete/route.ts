import { NextResponse } from "next/server";
import { STORAGE_BUCKETS } from "@/lib/experiences";
import { requireApiUser } from "@/lib/experience-server";
import { createServiceClient } from "@/utils/supabase/service";

const LIST_PAGE_SIZE = 100;
const REMOVE_BATCH_SIZE = 100;

async function listAllPathsUnderPrefix(
  service: ReturnType<typeof createServiceClient>,
  bucket: string,
  rootPrefix: string,
): Promise<string[]> {
  const files: string[] = [];
  const queue: string[] = [rootPrefix];

  while (queue.length > 0) {
    const currentPrefix = queue.shift()!;
    let offset = 0;

    while (true) {
      const { data, error } = await service.storage
        .from(bucket)
        .list(currentPrefix, {
          limit: LIST_PAGE_SIZE,
          offset,
        });

      if (error) {
        throw new Error(
          `Could not list files in ${bucket}: ${error.message}`,
        );
      }

      if (!data || data.length === 0) {
        break;
      }

      for (const item of data) {
        if (!item.name) continue;
        const fullPath = `${currentPrefix}/${item.name}`;
        if (item.id === null) {
          queue.push(fullPath);
        } else {
          files.push(fullPath);
        }
      }

      if (data.length < LIST_PAGE_SIZE) {
        break;
      }
      offset += LIST_PAGE_SIZE;
    }
  }

  return files;
}

async function removeUserBucketFiles(
  service: ReturnType<typeof createServiceClient>,
  bucket: string,
  userId: string,
) {
  const paths = await listAllPathsUnderPrefix(service, bucket, userId);

  for (let i = 0; i < paths.length; i += REMOVE_BATCH_SIZE) {
    const batch = paths.slice(i, i + REMOVE_BATCH_SIZE);
    const { error } = await service.storage.from(bucket).remove(batch);
    if (error) {
      throw new Error(
        `Could not remove files in ${bucket}: ${error.message}`,
      );
    }
  }
}

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if (!auth.ok) {
    return auth.response;
  }

  const { supabase, user } = auth;
  const sessionEmail = (user.email ?? "").trim().toLowerCase();
  if (!sessionEmail) {
    return NextResponse.json(
      { error: "Account email is unavailable." },
      { status: 400 },
    );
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

  const typedEmail =
    typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

  if (!typedEmail || typedEmail !== sessionEmail) {
    return NextResponse.json(
      { error: "Please type your exact account email to confirm." },
      { status: 400 },
    );
  }

  try {
    const service = createServiceClient();

    for (const bucket of [
      STORAGE_BUCKETS.images,
      STORAGE_BUCKETS.videos,
      STORAGE_BUCKETS.tracking,
    ]) {
      await removeUserBucketFiles(service, bucket, user.id);
    }

    const { error: deleteUserError } = await service.auth.admin.deleteUser(
      user.id,
    );

    if (deleteUserError) {
      console.error("POST /api/account/delete admin deleteUser failed:", deleteUserError);
      return NextResponse.json(
        { error: "Could not delete your account. Please try again." },
        { status: 500 },
      );
    }
  } catch (err) {
    console.error("POST /api/account/delete failed:", err);
    return NextResponse.json(
      {
        error:
          "Could not remove all stored files. Your account was not deleted. Please try again.",
      },
      { status: 500 },
    );
  }

  try {
    await supabase.auth.signOut({ scope: "local" });
  } catch (err) {
    console.error("POST /api/account/delete local signOut warning:", err);
  }

  return NextResponse.json({ deleted: true, redirectTo: "/" });
}
