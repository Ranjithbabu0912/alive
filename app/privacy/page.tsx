import type { Metadata } from "next";
import Link from "next/link";
import { BrandLogo } from "@/app/_components/BrandLogo";
import { SiteFooter } from "@/app/_components/SiteFooter";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How Alive handles account details, uploaded media, local camera processing, and Razorpay purchase records.",
  alternates: {
    canonical: "/privacy",
  },
};

export default function PrivacyPage() {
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

        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">
            Privacy Policy
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Operator: [Ranjith Babu] &middot; Jurisdiction: [TAMIL NADU / INDIA]
          </p>
        </div>

        <div className="space-y-5 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
              1. Information we collect
            </h2>
            <p>
              We collect only what is needed to run Alive: your account email
              address, the images, videos, and tracking target files you upload,
              and an anonymized one-way cryptographic hash (SHA-256 with a
              server secret) of a reporter&apos;s IP address to prevent
              duplicate abuse reports.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
              2. Camera access
            </h2>
            <p>
              When you use the scanner or a shared AR link, your camera feed is
              processed locally on your device in your browser to detect target
              images. The camera video feed is never uploaded to or stored on
              our servers.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
              3. Where data is stored
            </h2>
            <p>
              Account authentication, database records, and private media files
              are stored using Supabase. The web application is hosted and
              served on Vercel. Uploaded media buckets are private and accessed
              only via short-lived signed URLs after permission checks.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
              4. Payments and purchase records
            </h2>
            <p>
              Payments are processed by Razorpay. We store purchase records
              (email, pack, amount, date, and payment status) and never see or
              store your card details.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
              5. Deleting your data
            </h2>
            <p>
              You can delete individual experiences from your library at any
              time, or permanently delete your entire account and all uploaded
              files from the{" "}
              <Link
                href="/account"
                className="font-medium text-zinc-950 underline underline-offset-4 dark:text-zinc-100"
              >
                account deletion page
              </Link>{" "}
              when signed in. Purchase records may be kept for legal and
              accounting reasons even after account deletion.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
              6. Contact
            </h2>
            <p>
              For privacy questions or requests, email{" "}
              <span className="font-mono font-medium">
                Ranjithbabu.dev@gmail.com
              </span>{" "}
              ([Ranjithbabu.dev@gmail.com]).
            </p>
          </section>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
