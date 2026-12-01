import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { AuthForm } from "@/app/_components/AuthForm";

export const metadata: Metadata = {
  title: "Sign up",
  description:
    "Create an Alive account to turn printed photos and artwork into WebAR video experiences.",
  alternates: {
    canonical: "/signup",
  },
};

async function SignupGate() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect("/home");
  }

  return <AuthForm mode="signup" />;
}

export default function SignupPage() {
  return (
    <Suspense
      fallback={
        <main className="flex flex-1 items-center justify-center px-5 py-12">
          <p className="text-sm text-zinc-500">Loading...</p>
        </main>
      }
    >
      <SignupGate />
    </Suspense>
  );
}
