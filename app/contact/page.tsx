import type { Metadata } from "next";
import Link from "next/link";
import { BrandLogo } from "@/app/_components/BrandLogo";
import { SiteFooter } from "@/app/_components/SiteFooter";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Contact Alive for support, abuse reports, or privacy and billing questions.",
  alternates: {
    canonical: "/contact",
  },
};

export default function ContactPage() {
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

        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">Contact</h1>
          <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
            Need help with Alive, want to report abuse, or have a privacy
            question? Reach out using the contact details below.
          </p>
        </div>

        <section className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-5 text-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Email
            </p>
            <p className="mt-1 font-mono font-medium text-zinc-950 dark:text-zinc-50">
              Ranjithbabu.dev@gmail.com
            </p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Operator
            </p>
            <p className="mt-1 text-zinc-700 dark:text-zinc-300">
              [Ranjith Babu] &middot; [Ranjithbabu.dev@gmail.com]
            </p>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
