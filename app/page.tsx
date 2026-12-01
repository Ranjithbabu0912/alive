import type { Metadata } from "next";
import Link from "next/link";
import { BrandLogo } from "@/app/_components/BrandLogo";
import { SiteFooter } from "@/app/_components/SiteFooter";

export const metadata: Metadata = {
  title: {
    absolute: "Alive — Bring Printed Photos to Life in WebAR",
  },
  description:
    "Turn printed photos, cards, and artwork into interactive WebAR video experiences directly in the mobile browser—no app download required.",
  alternates: {
    canonical: "/",
  },
};

export default function LandingPage() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="flex flex-1 flex-col items-center justify-center px-6 py-16">
        <div className="w-full max-w-sm space-y-8 text-center">
          <div className="space-y-3">
            <div className="flex justify-center">
              <BrandLogo size={44} showWordmark={false} />
            </div>
            <div className="inline-flex items-center justify-center rounded-full border border-zinc-200 bg-white px-3.5 py-1 text-xs font-medium tracking-wide text-zinc-600 shadow-xs dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
              WebAR Studio
            </div>
            <h1 className="text-4xl font-semibold tracking-tight">Alive</h1>
            <p className="text-base text-zinc-600 dark:text-zinc-400">
              Turn any printed photo or artwork into an instant augmented reality
              video.
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <Link
              href="/signup"
              className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-zinc-950 px-5 text-sm font-semibold text-white transition hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
            >
              Create account
            </Link>
            <Link
              href="/login"
              className="inline-flex h-12 w-full items-center justify-center rounded-xl border border-zinc-200 bg-white px-5 text-sm font-semibold text-zinc-900 transition hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
            >
              Log in
            </Link>
            <Link
              href="/pricing"
              className="pt-1 text-sm font-medium text-zinc-600 underline underline-offset-4 transition hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              Pricing
            </Link>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
