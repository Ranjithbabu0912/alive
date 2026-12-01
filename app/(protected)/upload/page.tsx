import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { formatLimitReachedMessage } from "@/lib/experiences";
import { getCapacity } from "@/lib/plan-server";
import { UploadClient } from "@/app/_components/UploadClient";

export const metadata: Metadata = {
  title: "New AR Experience",
  robots: {
    index: false,
    follow: false,
  },
};

async function UploadGate() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  let cap;
  try {
    cap = await getCapacity(user.id, supabase);
  } catch {
    return (
      <main className="flex flex-1 flex-col items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          <h1 className="text-lg font-semibold">
            Could not load your capacity
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Please try again or go back to your library.
          </p>
          <Link
            href="/home"
            className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-zinc-950 px-4 text-sm font-semibold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            Back to library
          </Link>
        </div>
      </main>
    );
  }

  if (cap.used >= cap.capacity) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            {cap.used} of {cap.capacity} used
          </p>
          <h1 className="text-lg font-semibold">
            {formatLimitReachedMessage(cap.capacity)}
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Buy more experiences or delete an existing one to upload another.
          </p>
          <div className="flex flex-col gap-2.5">
            <Link
              href="/pricing"
              className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-zinc-950 px-4 text-sm font-semibold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              Buy more experiences
            </Link>
            <Link
              href="/home"
              className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-zinc-200 bg-white px-4 text-sm font-semibold text-zinc-900 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:hover:bg-zinc-800"
            >
              Back to library
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return <UploadClient used={cap.used} capacity={cap.capacity} />;
}

export default function UploadPage() {
  return (
    <Suspense
      fallback={
        <main className="flex flex-1 items-center justify-center px-5 py-12">
          <p className="text-sm text-zinc-500">Loading upload form...</p>
        </main>
      }
    >
      <UploadGate />
    </Suspense>
  );
}
