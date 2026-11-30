import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/utils/supabase/server";

async function FloatingCameraButton() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  return (
    <a
      href="/scan/index.html"
      aria-label="Open AR scanner"
      title="Scan AR"
      style={{
        bottom: "max(1.25rem, env(safe-area-inset-bottom))",
        right: "max(1.25rem, env(safe-area-inset-right))",
      }}
      className="fixed z-40 inline-flex h-14 w-14 items-center justify-center rounded-full bg-zinc-950 text-white shadow-lg ring-1 ring-black/10 transition hover:scale-105 hover:bg-zinc-800 active:scale-95 dark:bg-white dark:text-zinc-950 dark:ring-white/20 dark:hover:bg-zinc-200"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-6 w-6"
        aria-hidden="true"
      >
        <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
        <circle cx="12" cy="13" r="3" />
      </svg>
    </a>
  );
}

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col pb-24">
      {children}
      <Suspense fallback={null}>
        <FloatingCameraButton />
      </Suspense>
    </div>
  );
}
