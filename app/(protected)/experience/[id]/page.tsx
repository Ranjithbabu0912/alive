import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { createServiceClient } from "@/utils/supabase/service";
import {
  SIGNED_READ_TTL_SECONDS,
  STORAGE_BUCKETS,
  verifyRowOwnership,
  type ExperienceRow,
} from "@/lib/experiences";
import { ExperienceDetailClient } from "@/app/_components/ExperienceDetailClient";

export const metadata: Metadata = {
  title: "Experience Details",
  robots: {
    index: false,
    follow: false,
  },
};

type ExperiencePageProps = {
  params: Promise<{ id: string }>;
};

async function ExperienceLoader({ params }: ExperiencePageProps) {
  await connection();
  const { id } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: experience, error } = await supabase
    .from("experiences")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-4 px-5 py-12 text-center">
        <p className="text-sm text-red-600 dark:text-red-400">
          Could not load this experience. Please try again.
        </p>
        <Link
          href="/home"
          className="text-sm font-medium underline underline-offset-4"
        >
          Back to library
        </Link>
      </main>
    );
  }

  if (
    !experience ||
    !verifyRowOwnership(experience as Record<string, unknown>, user.id)
  ) {
    notFound();
  }

  const row = experience as ExperienceRow;
  let imageUrl: string | null = null;
  let videoUrl: string | null = null;

  if (row.image_path || row.video_path) {
    try {
      const service = createServiceClient();
      const [imageRes, videoRes] = await Promise.all([
        row.image_path
          ? service.storage
              .from(STORAGE_BUCKETS.images)
              .createSignedUrl(row.image_path, SIGNED_READ_TTL_SECONDS)
          : Promise.resolve({ data: null }),
        row.video_path
          ? service.storage
              .from(STORAGE_BUCKETS.videos)
              .createSignedUrl(row.video_path, SIGNED_READ_TTL_SECONDS)
          : Promise.resolve({ data: null }),
      ]);
      imageUrl = imageRes.data?.signedUrl ?? null;
      videoUrl = videoRes.data?.signedUrl ?? null;
    } catch (err) {
      console.error("Failed to create signed URLs for experience detail:", err);
    }
  }

  return (
    <ExperienceDetailClient
      experience={row}
      imageUrl={imageUrl}
      videoUrl={videoUrl}
    />
  );
}

export default function ExperiencePage({ params }: ExperiencePageProps) {
  return (
    <Suspense
      fallback={
        <main className="flex flex-1 items-center justify-center px-5 py-12">
          <p className="text-sm text-zinc-500">Loading experience...</p>
        </main>
      }
    >
      <ExperienceLoader params={params} />
    </Suspense>
  );
}
