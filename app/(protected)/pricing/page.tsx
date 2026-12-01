import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/utils/supabase/server";
import {
  PricingClient,
  type PricingPackCardData,
} from "@/app/_components/PricingClient";
import {
  computePackQuote,
  getCapacity,
  listPacks,
  QuoteValidationError,
  type UserCapacity,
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

  let cap: UserCapacity;
  let packCards: PricingPackCardData[];
  try {
    const [capacityInfo, allPacks] = await Promise.all([
      getCapacity(user.id, supabase),
      listPacks(supabase),
    ]);
    cap = capacityInfo;

    const visiblePacks = allPacks.filter(
      (pack) => pack.id === "starter" || pack.id === "pro",
    );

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
    return (
      <main className="flex flex-1 flex-col items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          <h1 className="text-lg font-semibold">Could not load packs</h1>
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
        <PricingClient
          initialCapacity={cap}
          packCards={packCards}
          userEmail={user.email ?? ""}
        />
      </main>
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
