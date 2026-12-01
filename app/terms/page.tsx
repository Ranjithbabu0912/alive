import type { Metadata } from "next";
import Link from "next/link";
import { BrandLogo } from "@/app/_components/BrandLogo";
import { SiteFooter } from "@/app/_components/SiteFooter";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Terms of Service for using Alive WebAR photo and video experiences.",
  alternates: {
    canonical: "/terms",
  },
};

export default function TermsPage() {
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
            Terms of Service
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Operator: [Ranjith Babu] &middot; Jurisdiction: [TAMIL NADU / INDIA]
          </p>
        </div>

        <div className="space-y-5 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
              1. Your content and rights
            </h2>
            <p>
              You must own or have all necessary rights, licenses, and
              permissions to the images and videos you upload to Alive. By
              uploading content, you grant us permission to store and serve it
              to power your AR experiences according to your sharing settings.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
              2. Prohibited content
            </h2>
            <p>
              You may not upload, share, or promote content that is illegal,
              sexually explicit, hateful, harassing, violent, deceptive, or
              infringing on anyone else&apos;s intellectual property or privacy
              rights.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
              3. Moderation and account closure
            </h2>
            <p>
              We may review reported experiences and remove content or suspend
              or close accounts that violate these terms, misuse the service, or
              create legal or safety risks.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
              4. One-time purchases and experience capacity
            </h2>
            <p>
              Alive includes a free base experience allowance. One-time pack
              purchases add permanent experience capacity, valid while the
              service is available and your account is in good standing. Upload
              capacity is enforced on the server, and deleting an existing
              experience frees a slot.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
              5. Refunds
            </h2>
            <p>
              Purchases are governed by our{" "}
              <Link
                href="/refunds"
                className="font-medium text-zinc-950 underline underline-offset-4 dark:text-zinc-100"
              >
                Refund Policy
              </Link>
              .
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
              6. Price changes
            </h2>
            <p>
              We may change prices for future purchases at any time. Price
              changes never affect past purchases.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
              7. Discontinuation of service
            </h2>
            <p>
              If we discontinue Alive, we will give at least 30 days&apos;
              notice by email before discontinuing the service.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
              8. Open and Closed share links
            </h2>
            <p>
              New experiences start Closed. As the owner, you control whether a
              share link is Open or Closed. Anyone who has an Open link and
              scans or photographs the target image can trigger and watch the
              linked video until you switch the link back to Closed.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
              9. Disclaimer
            </h2>
            <p>
              Alive is provided &ldquo;as is&rdquo; and &ldquo;as
              available,&rdquo; without warranties of any kind. We do not
              guarantee uninterrupted availability, device compatibility, or
              error-free operation.
            </p>
          </section>

          <section className="space-y-1.5">
            <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
              10. Contact
            </h2>
            <p>
              Questions about these terms can be sent to{" "}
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
