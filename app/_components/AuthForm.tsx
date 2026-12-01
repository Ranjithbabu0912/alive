"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  loginAction,
  signupAction,
  type AuthActionState,
} from "@/app/auth/actions";
import { BrandLogo } from "@/app/_components/BrandLogo";
import { SiteFooter } from "@/app/_components/SiteFooter";

type AuthFormProps = {
  mode: "login" | "signup";
  initialError?: string;
  nextPath?: string;
};

const INITIAL_STATE: AuthActionState = {};

export function AuthForm({ mode, initialError, nextPath }: AuthFormProps) {
  const isLogin = mode === "login";
  const action = isLogin ? loginAction : signupAction;
  const [state, formAction, isPending] = useActionState(action, INITIAL_STATE);

  const errorMessage = state.error ?? initialError;

  return (
    <div className="flex flex-1 flex-col">
      <main className="flex flex-1 flex-col items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm space-y-6">
        <div className="space-y-2 text-center">
          <Link
            href="/"
            className="inline-flex items-center justify-center"
          >
            <BrandLogo
              size={28}
              wordmarkClassName="text-xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50"
            />
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">
            {isLogin ? "Welcome back" : "Create your account"}
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {isLogin
              ? "Log in to manage your Alive scenes."
              : "Sign up to start bringing your images to life."}
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          {state.success ? (
            <div
              role="status"
              className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200"
            >
              <p className="font-medium">Check your email to confirm</p>
              <p>{state.success}</p>
              <Link
                href="/login"
                className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-emerald-900 px-4 text-sm font-medium text-white transition hover:bg-emerald-800 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400"
              >
                Go to log in
              </Link>
            </div>
          ) : (
            <form action={formAction} className="space-y-4">
              {isLogin && nextPath ? (
                <input type="hidden" name="next" value={nextPath} />
              ) : null}
              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
                >
                  {errorMessage}
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="email"
                  className="block text-sm font-medium text-zinc-800 dark:text-zinc-200"
                >
                  Email
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="you@example.com"
                  className="h-11 w-full rounded-xl border border-zinc-300 bg-white px-3.5 text-base text-zinc-950 outline-none transition placeholder:text-zinc-400 focus:border-zinc-950 focus:ring-2 focus:ring-zinc-950/10 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50 dark:placeholder:text-zinc-500 dark:focus:border-zinc-300 dark:focus:ring-zinc-300/15"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-zinc-800 dark:text-zinc-200"
                >
                  Password
                </label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete={isLogin ? "current-password" : "new-password"}
                  required
                  minLength={isLogin ? undefined : 6}
                  placeholder={isLogin ? "Your password" : "At least 6 characters"}
                  className="h-11 w-full rounded-xl border border-zinc-300 bg-white px-3.5 text-base text-zinc-950 outline-none transition placeholder:text-zinc-400 focus:border-zinc-950 focus:ring-2 focus:ring-zinc-950/10 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50 dark:placeholder:text-zinc-500 dark:focus:border-zinc-300 dark:focus:ring-zinc-300/15"
                />
              </div>

              <button
                type="submit"
                disabled={isPending}
                className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-zinc-950 px-4 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
              >
                {isPending
                  ? isLogin
                    ? "Logging in..."
                    : "Creating account..."
                  : isLogin
                    ? "Log in"
                    : "Sign up"}
              </button>
            </form>
          )}
        </div>

        <p className="text-center text-sm text-zinc-600 dark:text-zinc-400">
          {isLogin ? (
            <>
              Don&apos;t have an account?{" "}
              <Link
                href="/signup"
                className="font-medium text-zinc-950 underline underline-offset-4 dark:text-zinc-100"
              >
                Sign up
              </Link>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <Link
                href="/login"
                className="font-medium text-zinc-950 underline underline-offset-4 dark:text-zinc-100"
              >
                Log in
              </Link>
            </>
          )}
        </p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
