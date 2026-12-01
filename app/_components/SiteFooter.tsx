import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-zinc-200/80 px-5 py-5 dark:border-zinc-800/80">
      <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-zinc-500 dark:text-zinc-400">
        <Link
          href="/pricing"
          className="transition hover:text-zinc-900 dark:hover:text-zinc-200"
        >
          Pricing
        </Link>
        <Link
          href="/terms"
          className="transition hover:text-zinc-900 dark:hover:text-zinc-200"
        >
          Terms
        </Link>
        <Link
          href="/refunds"
          className="transition hover:text-zinc-900 dark:hover:text-zinc-200"
        >
          Refunds
        </Link>
        <Link
          href="/privacy"
          className="transition hover:text-zinc-900 dark:hover:text-zinc-200"
        >
          Privacy
        </Link>
        <Link
          href="/contact"
          className="transition hover:text-zinc-900 dark:hover:text-zinc-200"
        >
          Contact
        </Link>
      </div>
    </footer>
  );
}
