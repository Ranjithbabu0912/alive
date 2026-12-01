import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { logoutAction } from "@/app/auth/actions";
import { formatPaiseAsRupees } from "@/lib/experiences";
import {
  getCapacity,
  listPacks,
  type UserCapacity,
} from "@/lib/plan-server";
import { BrandLogo } from "@/app/_components/BrandLogo";
import { DeleteAccountClient } from "@/app/_components/DeleteAccountClient";

export const metadata: Metadata = {
  title: "Account",
  robots: {
    index: false,
    follow: false,
  },
};

type PurchaseHistoryRow = {
  id: string;
  created_at: string;
  paid_at: string | null;
  pack_id: string;
  slots_added: number;
  amount_paise: number;
  status: string;
};

function getRelevantDateIso(row: PurchaseHistoryRow): string {
  return row.paid_at ?? row.created_at;
}

function getRelevantTimestamp(row: PurchaseHistoryRow): number {
  const ts = Date.parse(getRelevantDateIso(row));
  return Number.isNaN(ts) ? 0 : ts;
}

function formatPurchaseDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return "—";
  }
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(parsed);
}

function getStatusLabel(status: string): string {
  if (status === "failed") {
    return "Payment failed";
  }
  if (status === "paid") {
    return "Paid";
  }
  if (status === "refunded") {
    return "Refunded";
  }
  return status;
}

function getStatusBadgeClass(status: string): string {
  switch (status) {
    case "paid":
      return "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300";
    case "refunded":
      return "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300";
    case "failed":
      return "bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300";
    default:
      return "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300";
  }
}

async function AuthenticatedAccount() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  let cap: UserCapacity | null = null;
  let purchases: PurchaseHistoryRow[] = [];
  let purchasesError = false;
  const packNameById = new Map<string, string>();

  const [capResult, packsResult, purchasesResult] = await Promise.allSettled([
    getCapacity(user.id, supabase),
    listPacks(supabase),
    supabase
      .from("purchases")
      .select(
        "id, created_at, paid_at, pack_id, slots_added, amount_paise, status",
      )
      .eq("user_id", user.id)
      .in("status", ["paid", "refunded", "failed"])
      .order("created_at", { ascending: false }),
  ]);

  if (capResult.status === "fulfilled") {
    cap = capResult.value;
  }

  if (packsResult.status === "fulfilled") {
    for (const pack of packsResult.value) {
      packNameById.set(pack.id, pack.name);
    }
  }

  if (purchasesResult.status === "fulfilled") {
    if (purchasesResult.value.error) {
      console.error("[account] purchases load error:", purchasesResult.value.error);
      purchasesError = true;
    } else {
      purchases = (
        (purchasesResult.value.data ?? []) as PurchaseHistoryRow[]
      ).sort((a, b) => getRelevantTimestamp(b) - getRelevantTimestamp(a));
    }
  } else {
    purchasesError = true;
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
          <BrandLogo size={22} />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-5 py-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Account</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Manage your Alive session, experience capacity, and account data.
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
              Experience capacity
            </p>
            {cap ? (
              <>
                <p className="text-base font-semibold">
                  {cap.used} of {cap.capacity} used
                </p>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  {cap.freeBase} free + {cap.purchasedSlots} purchased
                </p>
              </>
            ) : (
              <p className="text-xs font-medium text-red-700 dark:text-red-300">
                Could not load your capacity details right now.
              </p>
            )}
          </div>
          <Link
            href="/pricing"
            className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-zinc-950 px-4 text-sm font-semibold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            Buy more experiences
          </Link>
        </section>

        <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="space-y-0.5">
            <h2 className="text-base font-semibold tracking-tight">
              Purchase history
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              One-time experience pack activity on your account.
            </p>
          </div>

          {purchasesError ? (
            <p className="text-xs font-medium text-red-700 dark:text-red-300">
              Could not load your purchase history right now.
            </p>
          ) : purchases.length === 0 ? (
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              No pack purchases yet.
            </p>
          ) : (
            <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {purchases.map((purchase) => {
                const packLabel =
                  packNameById.get(purchase.pack_id) ?? purchase.pack_id;
                const slotsUnit =
                  purchase.slots_added === 1 ? "experience" : "experiences";
                const isFailed = purchase.status === "failed";
                const displayDate = formatPurchaseDate(
                  getRelevantDateIso(purchase),
                );

                return (
                  <li
                    key={purchase.id}
                    className="flex flex-col justify-between gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold">
                        {packLabel}
                        {!isFailed ? (
                          <span className="font-normal text-zinc-600 dark:text-zinc-400">
                            {" "}
                            (+{purchase.slots_added} {slotsUnit})
                          </span>
                        ) : null}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {displayDate}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-3 sm:justify-end">
                      {!isFailed ? (
                        <span className="text-sm font-medium">
                          {formatPaiseAsRupees(purchase.amount_paise)}
                        </span>
                      ) : null}
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${getStatusBadgeClass(
                          purchase.status,
                        )}`}
                      >
                        {getStatusLabel(purchase.status)}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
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
