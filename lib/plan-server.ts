import { type SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/server";

export type PlanRecord = {
  id: string;
  name: string;
  max_experiences: number;
  sort_order: number;
};

export type UserPlanSummary = {
  planId: string;
  planName: string;
  maxExperiences: number;
  used: number;
};

const DEFAULT_FREE_PLAN: PlanRecord = {
  id: "free",
  name: "Free",
  max_experiences: 1,
  sort_order: 0,
};

export async function getPlanSummaryForUser(
  supabase: SupabaseClient,
  userId: string,
): Promise<UserPlanSummary> {
  const { data: profileRow, error: profileError } = await supabase
    .from("profiles")
    .select("plan")
    .eq("id", userId)
    .maybeSingle();

  if (profileError) {
    console.error("Failed to read user profile plan:", profileError);
    throw new Error("Could not load your plan details.");
  }

  const hasProfilePlan = Boolean(
    profileRow && typeof profileRow.plan === "string" && profileRow.plan.trim(),
  );
  const targetPlanId = hasProfilePlan
    ? (profileRow!.plan as string)
    : DEFAULT_FREE_PLAN.id;

  const { data: planRow, error: planError } = await supabase
    .from("plans")
    .select("id, name, max_experiences")
    .eq("id", targetPlanId)
    .maybeSingle();

  if (planError) {
    console.error("Failed to read plan details:", planError);
    throw new Error("Could not load your plan details.");
  }

  if (!planRow && hasProfilePlan) {
    console.error("Assigned plan not found in plans table:", targetPlanId);
    throw new Error("Could not load your plan details.");
  }

  const { count, error: countError } = await supabase
    .from("experiences")
    .select("id", { count: "exact", head: true });

  if (countError) {
    console.error("Failed to count user experiences:", countError);
    throw new Error("Could not load your plan details.");
  }

  const resolvedPlan = planRow as Pick<
    PlanRecord,
    "id" | "name" | "max_experiences"
  > | null;

  return {
    planId: resolvedPlan?.id ?? DEFAULT_FREE_PLAN.id,
    planName: resolvedPlan?.name ?? DEFAULT_FREE_PLAN.name,
    maxExperiences:
      typeof resolvedPlan?.max_experiences === "number"
        ? resolvedPlan.max_experiences
        : DEFAULT_FREE_PLAN.max_experiences,
    used: count ?? 0,
  };
}

export async function getLoggedInUserPlan(): Promise<{
  userId: string;
  email: string | null;
  supabase: SupabaseClient;
  plan: UserPlanSummary;
} | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  const plan = await getPlanSummaryForUser(supabase, user.id);
  return {
    userId: user.id,
    email: user.email ?? null,
    supabase,
    plan,
  };
}

export async function listPlans(
  supabase: SupabaseClient,
): Promise<PlanRecord[]> {
  const { data, error } = await supabase
    .from("plans")
    .select("id, name, max_experiences, sort_order")
    .order("sort_order", { ascending: true });

  if (error || !data) {
    console.error("Failed to list plans:", error);
    throw new Error("Could not load plans.");
  }

  return data as PlanRecord[];
}
