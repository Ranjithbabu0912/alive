import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/utils/supabase/server";
import {
  getPlanSummaryForUser,
  listPlans,
  type PlanRecord,
  type UserPlanSummary,
} from "@/lib/plan-server";

async function PricingContent() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  let currentPlan: UserPlanSummary;
  let plans: PlanRecord[];
  try {
    [currentPlan, plans] = await Promise.all([
      getPlanSummaryForUser(supabase, user.id),
      listPlans(supabase),
    ]);
  } catch {
    return (
      <main className="flex flex-1 flex-col items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          <h1 className="text-lg font-semibold">Could not load plans</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Please try again or return to your library.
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

  const visiblePlans = plans.filter(
    (plan) => plan.id !== "legacy" || plan.id === currentPlan.planId,
  );

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4 px-5 py-4">
          <Link
            href="/home"
            className="text-sm font-medium text-zinc-600 transition hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            &larr; Back to library
          </Link>
          <span className="text-sm font-semibold tracking-tight">Alive</span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-5 py-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Plans</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Current plan:{" "}
            <span className="font-semibold text-zinc-950 dark:text-zinc-50">
              {currentPlan.planName}
            </span>{" "}
            &middot; {currentPlan.used} of {currentPlan.maxExperiences} used
          </p>
        </div>

        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {visiblePlans.map((plan) => {
            const isCurrent = plan.id === currentPlan.planId;
            const isFree = plan.id === "free";
            const unit =
              plan.max_experiences === 1 ? "experience" : "experiences";

            return (
              <li
                key={plan.id}
                className={`flex flex-col justify-between gap-5 rounded-2xl border p-5 shadow-xs ${
                  isCurrent
                    ? "border-zinc-950 bg-white dark:border-white dark:bg-zinc-900"
                    : "border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-lg font-semibold tracking-tight">
                      {plan.name}
                    </h2>
                    {isCurrent && (
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                        Current plan
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">
                    Up to{" "}
                    <span className="font-semibold text-zinc-950 dark:text-zinc-50">
                      {plan.max_experiences}
                    </span>{" "}
                    {unit}
                  </p>
                </div>

                {isCurrent ? (
                  <div className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 px-4 text-xs font-semibold text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
                    Active plan
                  </div>
                ) : isFree ? (
                  <div className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 px-4 text-xs font-semibold text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-500">
                    Free tier
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="inline-flex h-10 w-full cursor-not-allowed items-center justify-center rounded-xl bg-zinc-200 px-4 text-sm font-semibold text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
                  >
                    Coming soon
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </main>
    </div>
  );
}

export default function PricingPage() {
  return (
    <Suspense
      fallback={
        <main className="flex flex-1 items-center justify-center px-5 py-12">
          <p className="text-sm text-zinc-500">Loading plans...</p>
        </main>
      }
    >
      <PricingContent />
    </Suspense>
  );
}
