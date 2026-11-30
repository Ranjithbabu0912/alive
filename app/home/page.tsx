import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { logoutAction } from "@/app/auth/actions";

async function AuthenticatedHome() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <main className="flex flex-1 flex-col items-center justify-center px-5 py-12">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Alive
          </p>
          <h1 className="text-xl font-semibold tracking-tight break-all">
            Welcome, {user.email}
          </h1>
        </div>

        <form action={logoutAction}>
          <button
            type="submit"
            className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-zinc-200 bg-zinc-950 px-4 text-sm font-semibold text-white transition hover:bg-zinc-800 dark:border-zinc-700 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            Log out
          </button>
        </form>
      </div>
    </main>
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <main className="flex flex-1 items-center justify-center px-5 py-12">
          <p className="text-sm text-zinc-500">Loading...</p>
        </main>
      }
    >
      <AuthenticatedHome />
    </Suspense>
  );
}
