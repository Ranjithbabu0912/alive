import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { formatPaiseAsRupees } from "@/lib/experiences";
import { BrandLogo } from "@/app/_components/BrandLogo";
import { SiteFooter } from "@/app/_components/SiteFooter";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "View Alive WebAR experience packs and one-time pricing. Start with 1 free experience and add permanent, stackable slots anytime.",
  alternates: {
    canonical: "/pricing",
  },
};
import {
  PricingClient,
  type PricingPackCardData,
} from "@/app/_components/PricingClient";
import {
  computePackQuote,
  getCapacity,
  listPacks,
  QuoteValidationError,
  type PackRecord,
  type UserCapacity,
} from "@/lib/plan-server";

function filterVisiblePacks(packs: PackRecord[]): PackRecord[] {
  return packs.filter((pack) => pack.id === "starter" || pack.id === "pro");
}

function PricingLoadError({ isLoggedIn }: { isLoggedIn: boolean }) {
  return (
    <div className="flex flex-1 flex-col">
      <main className="flex flex-1 flex-col items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          <h1 className="text-lg font-semibold">Could not load packs</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {isLoggedIn
              ? "Please try again or return to your library."
              : "Please try again in a moment."}
          </p>
          <Link
            href={isLoggedIn ? "/home" : "/"}
            className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-zinc-950 px-4 text-sm font-semibold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            {isLoggedIn ? "Back to library" : "Back to home"}
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

function PublicPricingView({ packs }: { packs: PackRecord[] }) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4 px-5 py-4">
          <Link href="/" className="inline-flex items-center">
            <BrandLogo
              size={24}
              wordmarkClassName="text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50"
            />
          </Link>
          <Link
            href="/login?next=/pricing"
            className="text-xs font-medium text-zinc-600 transition hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            Log in
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-5 py-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight">
            Buy more experiences
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            One-time packs add permanent slots that stack and never expire. Each
            pack can be bought again at any time.
          </p>
        </div>

        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {packs.map((pack) => {
            const slotsUnit = pack.slots === 1 ? "experience" : "experiences";

            return (
              <li
                key={pack.id}
                className="flex flex-col justify-between gap-5 rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="text-lg font-semibold tracking-tight">
                      {pack.name}
                    </h2>
                    <div className="flex flex-col items-end text-right">
                      <span className="text-xl font-semibold tracking-tight">
                        {formatPaiseAsRupees(pack.price_paise)}
                      </span>
                      <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        Prices include all applicable taxes
                      </span>
                    </div>
                  </div>
                  <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                    +{pack.slots} {slotsUnit}
                  </p>
                </div>

                <Link
                  href="/login?next=/pricing"
                  className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-zinc-950 px-4 text-sm font-semibold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                >
                  Log in to buy
                </Link>
              </li>
            );
          })}
        </ul>
      </main>

      <SiteFooter />
    </div>
  );
}

async function PricingContent() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    let publicPacks: PackRecord[];
    try {
      publicPacks = filterVisiblePacks(await listPacks(supabase));
    } catch {
      return <PricingLoadError isLoggedIn={false} />;
    }
    return <PublicPricingView packs={publicPacks} />;
  }

  let cap: UserCapacity;
  let packCards: PricingPackCardData[];
  try {
    const [capacityInfo, allPacks] = await Promise.all([
      getCapacity(user.id, supabase),
      listPacks(supabase),
    ]);
    cap = capacityInfo;

    const visiblePacks = filterVisiblePacks(allPacks);

    packCards = await Promise.all(
      visiblePacks.map(async (pack) => {
        try {
          const quote = await computePackQuote(pack.id, user.id, supabase);
          return { pack, quote, quoteError: null };
        } catch (err) {
          if (err instanceof QuoteValidationError) {
            return { pack, quote: null, quoteError: err.message };
          }
          throw err;
        }
      }),
    );
  } catch {
    return <PricingLoadError isLoggedIn />;
  }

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
          <BrandLogo size={22} />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-5 py-6">
        <PricingClient
          initialCapacity={cap}
          packCards={packCards}
          userEmail={user.email ?? ""}
        />
      </main>

      <SiteFooter />
    </div>
  );
}

export default function PricingPage() {
  return (
    <Suspense
      fallback={
        <main className="flex flex-1 items-center justify-center px-5 py-12">
          <p className="text-sm text-zinc-500">Loading packs...</p>
        </main>
      }
    >
      <PricingContent />
    </Suspense>
  );
}
