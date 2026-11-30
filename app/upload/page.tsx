import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { MAX_FREE_UPLOADS } from "@/lib/experiences";
import { UploadClient } from "@/app/_components/UploadClient";

async function UploadGate() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { count } = await supabase
    .from("experiences")
    .select("id", { count: "exact", head: true });

  if ((count ?? 0) >= MAX_FREE_UPLOADS) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          <h1 className="text-lg font-semibold">
            You&apos;ve used your 5 free uploads
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Delete an existing experience from your library to upload a new one.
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

  return <UploadClient />;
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
