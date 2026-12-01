import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { createServiceClient } from "@/utils/supabase/service";
import { logoutAction } from "@/app/auth/actions";
import {
  formatLimitReachedMessage,
  SIGNED_READ_TTL_SECONDS,
  STORAGE_BUCKETS,
  verifyRowOwnership,
  type ExperienceRow,
} from "@/lib/experiences";
import { getCapacity } from "@/lib/plan-server";
import { BrandLogo } from "@/app/_components/BrandLogo";
import { DeleteExperienceButton } from "@/app/_components/DeleteExperienceButton";
import { BackgroundScannerPrebuild } from "@/app/_components/BackgroundScannerPrebuild";

export const metadata: Metadata = {
  title: "Library",
  robots: {
    index: false,
    follow: false,
  },
};

type ExperienceCardData = ExperienceRow & {
  thumbnailUrl: string | null;
};

async function loadExperiencesWithThumbnails(
  rows: ExperienceRow[],
): Promise<ExperienceCardData[]> {
  const rowsWithImages = rows.filter((row) => Boolean(row.image_path));
  if (rowsWithImages.length === 0) {
    return rows.map((row) => ({ ...row, thumbnailUrl: null }));
  }

  const urlMap = new Map<string, string>();
  try {
    const service = createServiceClient();
    const paths = rowsWithImages.map((r) => r.image_path as string);
    const { data } = await service.storage
      .from(STORAGE_BUCKETS.images)
      .createSignedUrls(paths, SIGNED_READ_TTL_SECONDS);

    if (data) {
      for (const item of data) {
        if (item.path && item.signedUrl) {
          urlMap.set(item.path, item.signedUrl);
        }
      }
    }
  } catch (err) {
    console.error("Could not generate thumbnail signed URLs:", err);
  }

  return rows.map((row) => ({
    ...row,
    thumbnailUrl: row.image_path ? (urlMap.get(row.image_path) ?? null) : null,
  }));
}

async function AuthenticatedHome() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  let { data: rawRows, error: fetchError } = await supabase
    .from("experiences")
    .select("*")
    .order("created_at", { ascending: false });

  if (fetchError && fetchError.code === "PGRST204") {
    const fallback = await supabase.from("experiences").select("*");
    rawRows = fallback.data;
    fetchError = fallback.error;
  }

  const experiences = rawRows
    ? (rawRows as ExperienceRow[]).filter((row) =>
        verifyRowOwnership(row as unknown as Record<string, unknown>, user.id),
      )
    : [];
  const [cards, capacityInfo] = await Promise.all([
    loadExperiencesWithThumbnails(experiences),
    getCapacity(user.id, supabase).catch(() => null),
  ]);

  const capacityError = capacityInfo === null;
  const usedCount = cards.length;
  const capacity = capacityInfo?.capacity ?? null;
  const limitReached = capacity !== null ? usedCount >= capacity : false;

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4 px-5 py-4">
          <div className="min-w-0 space-y-0.5">
            <BrandLogo
              size={24}
              wordmarkClassName="text-lg font-semibold tracking-tight text-zinc-950 dark:text-zinc-50"
            />
            <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
              {user.email}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/account"
              className="inline-flex h-9 items-center justify-center rounded-lg border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Account
            </Link>
            <form action={logoutAction}>
              <button
                type="submit"
                className="inline-flex h-9 items-center justify-center rounded-lg border border-zinc-200 bg-white px-3.5 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Log out
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-5 py-6">
        <div className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-zinc-900">
          <div className="space-y-0.5">
            {capacityError || capacity === null ? (
              <>
                <p className="text-sm font-semibold">Capacity unavailable</p>
                <p className="text-xs font-medium text-red-700 dark:text-red-300">
                  Could not load your capacity details. Please refresh the page.
                </p>
              </>
            ) : (
              <>
                <p className="text-sm font-semibold">
                  {usedCount} of {capacity} used
                </p>
                {limitReached ? (
                  <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
                    {formatLimitReachedMessage(capacity)}
                  </p>
                ) : (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Upload an image target and MP4 video to create an AR experience.
                  </p>
                )}
              </>
            )}
          </div>

          {capacityError || capacity === null ? (
            <button
              type="button"
              disabled
              className="inline-flex h-10 shrink-0 cursor-not-allowed items-center justify-center rounded-xl bg-zinc-200 px-4 text-sm font-semibold text-zinc-500 dark:bg-zinc-800 dark:text-zinc-500"
            >
              Add
            </button>
          ) : limitReached ? (
            <div className="flex items-center gap-2 shrink-0">
              <Link
                href="/pricing"
                className="inline-flex h-10 items-center justify-center rounded-xl bg-zinc-950 px-4 text-sm font-semibold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
              >
                Buy more experiences
              </Link>
              <button
                type="button"
                disabled
                className="inline-flex h-10 cursor-not-allowed items-center justify-center rounded-xl bg-zinc-200 px-4 text-sm font-semibold text-zinc-500 dark:bg-zinc-800 dark:text-zinc-500"
              >
                Add
              </button>
            </div>
          ) : (
            <Link
              href="/upload"
              className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-zinc-950 px-4 text-sm font-semibold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              Add
            </Link>
          )}
        </div>

        {fetchError && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
          >
            Could not load your library. Please refresh the page.
          </div>
        )}

        {cards.length === 0 && !fetchError ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-14 text-center dark:border-zinc-800 dark:bg-zinc-900/60">
            <h2 className="text-base font-semibold">No experiences yet</h2>
            <p className="mt-1 max-w-xs text-sm text-zinc-500 dark:text-zinc-400">
              Tap Add to pair a printed image with a video and bring it to life.
            </p>
            <Link
              href="/upload"
              className="mt-5 inline-flex h-10 items-center justify-center rounded-xl bg-zinc-950 px-4 text-sm font-semibold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              Add your first experience
            </Link>
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {cards.map((exp) => {
              const isReady = exp.status === "ready";

              return (
                <li
                  key={exp.id}
                  className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xs dark:border-zinc-800 dark:bg-zinc-900"
                >
                  {isReady ? (
                    <Link href={`/experience/${exp.id}`} className="block group">
                      <div className="aspect-video w-full overflow-hidden bg-zinc-100 dark:bg-zinc-800">
                        {exp.thumbnailUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={exp.thumbnailUrl}
                            alt={exp.title}
                            className="h-full w-full object-cover transition duration-200 group-hover:scale-[1.02]"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-xs text-zinc-400">
                            No preview
                          </div>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-3 p-4">
                        <h2 className="truncate text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                          {exp.title}
                        </h2>
                        <span
                          className={
                            exp.is_open
                              ? "shrink-0 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                              : "shrink-0 rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                          }
                        >
                          {exp.is_open ? "Open" : "Closed"}
                        </span>
                      </div>
                    </Link>
                  ) : (
                    <div>
                      <div className="flex aspect-video w-full items-center justify-center bg-zinc-100 text-xs text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                        {exp.thumbnailUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={exp.thumbnailUrl}
                            alt={exp.title}
                            className="h-full w-full object-cover opacity-60"
                          />
                        ) : (
                          "Incomplete upload"
                        )}
                      </div>
                      <div className="flex items-start justify-between gap-3 p-4">
                        <div className="min-w-0 space-y-1">
                          <h2 className="truncate text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                            {exp.title}
                          </h2>
                          <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
                            Upload didn&apos;t finish
                          </p>
                        </div>
                        <DeleteExperienceButton
                          experienceId={exp.id}
                          title={exp.title}
                        />
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </main>
      <BackgroundScannerPrebuild />
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <main className="flex flex-1 items-center justify-center px-5 py-12">
          <p className="text-sm text-zinc-500">Loading library...</p>
        </main>
      }
    >
      <AuthenticatedHome />
    </Suspense>
  );
}
