import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { logoutAction } from "@/app/auth/actions";
import { getPlanSummaryForUser, type UserPlanSummary } from "@/lib/plan-server";
import { DeleteAccountClient } from "@/app/_components/DeleteAccountClient";

async function AuthenticatedAccount() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  let plan: UserPlanSummary | null = null;
  try {
    plan = await getPlanSummaryForUser(supabase, user.id);
  } catch {
    plan = null;
  }

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-4 px-5 py-4">
          <Link
            href="/home"
            className="text-sm font-medium text-zinc-600 transition hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            &larr; Back to library
          </Link>
          <span className="text-sm font-semibold tracking-tight">Alive</span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-5 py-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Account</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Manage your Alive session, plan, and account data.
          </p>
        </div>

        <section className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-5 sm:flex-row sm:items-center dark:border-zinc-800 dark:bg-zinc-900">
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Signed in as
            </p>
            <p className="truncate text-sm font-semibold">{user.email}</p>
          </div>
          <form action={logoutAction}>
            <button
              type="submit"
              className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-white px-4 text-sm font-semibold text-zinc-900 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:hover:bg-zinc-800"
            >
              Log out
            </button>
          </form>
        </section>

        <section className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-5 sm:flex-row sm:items-center dark:border-zinc-800 dark:bg-zinc-900">
          <div className="space-y-1">
            <p className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Current plan
            </p>
            {plan ? (
              <>
                <p className="text-base font-semibold">{plan.planName}</p>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  {plan.used} of {plan.maxExperiences} used
                </p>
              </>
            ) : (
              <p className="text-xs font-medium text-red-700 dark:text-red-300">
                Could not load your plan details right now.
              </p>
            )}
          </div>
          <Link
            href="/pricing"
            className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-zinc-950 px-4 text-sm font-semibold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            View plans
          </Link>
        </section>

        <DeleteAccountClient userEmail={user.email ?? ""} />
      </main>
    </div>
  );
}

export default function AccountPage() {
  return (
    <Suspense
      fallback={
        <main className="flex flex-1 items-center justify-center px-5 py-12">
          <p className="text-sm text-zinc-500">Loading account...</p>
        </main>
      }
    >
      <AuthenticatedAccount />
    </Suspense>
  );
}
