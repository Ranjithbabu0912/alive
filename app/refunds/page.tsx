import type { Metadata } from "next";
import Link from "next/link";
import { BrandLogo } from "@/app/_components/BrandLogo";
import { SiteFooter } from "@/app/_components/SiteFooter";

export const metadata: Metadata = {
  title: "Refund Policy",
  description:
    "Refund Policy for one-time Alive WebAR experience pack purchases.",
  alternates: {
    canonical: "/refunds",
  },
};

export default function RefundsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-4 px-5 py-4">
          <Link href="/" className="inline-flex items-center">
            <BrandLogo
              size={24}
              wordmarkClassName="text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50"
            />
          </Link>
          <Link
            href="/login"
            className="text-xs font-medium text-zinc-600 transition hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            Log in
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-5 py-8">
        <div
          role="note"
          className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold tracking-wide text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
        >
          DRAFT: pending legal review
        </div>

        <h1 className="text-2xl font-semibold tracking-tight">Refund Policy</h1>

        <div className="space-y-5 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
          <section className="space-y-1.5">
            <p>
              All purchases are final and non-refundable, except (a) where
              applicable law requires a refund, and (b) where a payment was
              charged more than once for the same purchase, in which case the
              duplicate charge will be refunded.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
              How to request a refund
            </h2>
            <p>
              To request a refund, email{" "}
              <span className="font-mono font-medium">
                Ranjithbabu.dev@gmail.com
              </span>{" "}
              and include the email on your account and the payment date.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
              Effect of an approved refund
            </h2>
            <p>
              An approved refund removes the experiences that purchase added.
              You keep your existing experiences, but you cannot add new ones
              until you are within your capacity.
            </p>
          </section>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
