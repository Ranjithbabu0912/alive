import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { AuthForm } from "@/app/_components/AuthForm";

export const metadata: Metadata = {
  title: "Log in",
  description:
    "Log in to Alive to upload target images, manage AR scenes, and open your personal WebAR scanner.",
  alternates: {
    canonical: "/login",
  },
};

type LoginPageProps = {
  searchParams: Promise<{ error?: string; next?: string }>;
};

async function LoginGate({ searchParams }: LoginPageProps) {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect("/home");
  }

  const params = await searchParams;
  const initialError =
    params.error === "confirmation_failed"
      ? "That confirmation link is invalid or expired. Please try logging in or signing up again."
      : undefined;

  return (
    <AuthForm
      mode="login"
      initialError={initialError}
      nextPath={typeof params.next === "string" ? params.next : undefined}
    />
  );
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <Suspense
      fallback={
        <main className="flex flex-1 items-center justify-center px-5 py-12">
          <p className="text-sm text-zinc-500">Loading...</p>
        </main>
      }
    >
      <LoginGate searchParams={searchParams} />
    </Suspense>
  );
}
