"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";

export type AuthActionState = {
  error?: string;
  success?: string;
};

function mapAuthError(error: { message?: string; code?: string }): string {
  const code = error.code ?? "";
  const message = error.message ?? "";

  if (
    code === "invalid_credentials" ||
    /invalid login credentials/i.test(message)
  ) {
    return "Incorrect email or password. Please try again.";
  }

  if (
    code === "email_not_confirmed" ||
    /email not confirmed/i.test(message)
  ) {
    return "Please confirm your email address first. Check your inbox for the confirmation link.";
  }

  if (
    code === "user_already_exists" ||
    code === "email_exists" ||
    /already registered/i.test(message) ||
    /already exists/i.test(message)
  ) {
    return "An account with this email already exists. Try logging in instead.";
  }

  if (
    code === "weak_password" ||
    /password should be at least/i.test(message) ||
    /weak password/i.test(message)
  ) {
    return "Password is too weak. Please use at least 6 characters.";
  }

  if (
    code === "invalid_email" ||
    /invalid email/i.test(message) ||
    /unable to validate email/i.test(message)
  ) {
    return "Please enter a valid email address.";
  }

  if (
    code === "over_email_send_rate_limit" ||
    code === "over_request_rate_limit" ||
    /rate limit/i.test(message)
  ) {
    return "Too many attempts. Please wait a moment and try again.";
  }

  return "Something went wrong. Please try again.";
}

function getRequestOrigin(headerStore: Headers): string {
  const origin = headerStore.get("origin");
  if (origin) {
    return origin;
  }
  const host =
    headerStore.get("x-forwarded-host") ?? headerStore.get("host");
  if (!host) {
    return "";
  }
  const proto = headerStore.get("x-forwarded-proto") ?? "https";
  return `${proto}://${host}`;
}

export async function loginAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const rawNext = String(formData.get("next") ?? "").trim();

  if (!email || !password) {
    return { error: "Please enter both your email and password." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    return { error: mapAuthError(error) };
  }

  const redirectTo =
    rawNext.startsWith("/") &&
    !rawNext.startsWith("//") &&
    !rawNext.includes("\\")
      ? rawNext
      : "/home";

  redirect(redirectTo);
}

export async function signupAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email) {
    return { error: "Please enter your email address." };
  }

  if (password.length < 6) {
    return {
      error: "Password is too weak. Please use at least 6 characters.",
    };
  }

  const headerStore = await headers();
  const origin = getRequestOrigin(headerStore);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: origin
      ? {
          emailRedirectTo: `${origin}/auth/callback`,
        }
      : undefined,
  });

  if (error) {
    return { error: mapAuthError(error) };
  }

  if (
    data.user &&
    Array.isArray(data.user.identities) &&
    data.user.identities.length === 0
  ) {
    return {
      error: "An account with this email already exists. Try logging in instead.",
    };
  }

  if (data.session) {
    redirect("/home");
  }

  return {
    success: `Check your email to confirm your account. We sent a confirmation link to ${email}.`,
  };
}

export async function logoutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
