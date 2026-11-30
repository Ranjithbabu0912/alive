import { type SupabaseClient } from "@supabase/supabase-js";
import { verifyRowOwnership, type ExperienceRow } from "@/lib/experiences";

export const SIGNED_SCAN_TTL_SECONDS = 3600;

export function getCombinedMindPath(userId: string): string {
  return `${userId}/combined.mind`;
}

export function arraysEqual(a: unknown, b: string[]): boolean {
  if (!Array.isArray(a) || a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < b.length; i++) {
    if (a[i] !== b[i]) {
      return false;
    }
  }
  return true;
}

export function parseIdsFromBody(body: Record<string, unknown>): string[] | null {
  if (!Array.isArray(body.ids) || body.ids.length === 0) {
    return null;
  }
  const ids: string[] = [];
  for (const item of body.ids) {
    if (typeof item !== "string" || item.trim().length === 0) {
      return null;
    }
    ids.push(item);
  }
  return ids;
}

export async function loadReadyExperiences(
  supabase: SupabaseClient,
  userId: string,
): Promise<{
  experiences: ExperienceRow[];
  ids: string[];
  error: Error | null;
}> {
  const { data, error } = await supabase
    .from("experiences")
    .select("*")
    .eq("status", "ready")
    .order("created_at", { ascending: true });

  if (error) {
    return {
      experiences: [],
      ids: [],
      error: new Error(error.message),
    };
  }

  const experiences = ((data ?? []) as ExperienceRow[]).filter((row) =>
    verifyRowOwnership(row as unknown as Record<string, unknown>, userId),
  );

  return {
    experiences,
    ids: experiences.map((exp) => exp.id),
    error: null,
  };
}
