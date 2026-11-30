import { NextResponse } from "next/server";
import {
  isValidUuid,
  validateTitle,
  verifyRowOwnership,
} from "@/lib/experiences";
import {
  removeExperienceFiles,
  requireApiUser,
} from "@/lib/experience-server";

type RouteContext = {
  params: Promise<{ id: string }>;
};

const ALLOWED_PATCH_KEYS = new Set(["title", "is_open"]);

export async function PATCH(request: Request, context: RouteContext) {
  const auth = await requireApiUser();
  if (!auth.ok) {
    return auth.response;
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid id." }, { status: 400 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 },
    );
  }

  if (
    typeof rawBody !== "object" ||
    rawBody === null ||
    Array.isArray(rawBody)
  ) {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 },
    );
  }

  const body = rawBody as Record<string, unknown>;
  const keys = Object.keys(body);

  if (keys.length === 0) {
    return NextResponse.json(
      { error: "No valid fields provided." },
      { status: 400 },
    );
  }

  for (const key of keys) {
    if (!ALLOWED_PATCH_KEYS.has(key)) {
      return NextResponse.json(
        { error: `Field "${key}" cannot be updated.` },
        { status: 400 },
      );
    }
  }

  const updates: { title?: string; is_open?: boolean } = {};

  if ("title" in body) {
    const titleCheck = validateTitle(body.title);
    if (!titleCheck.ok) {
      return NextResponse.json({ error: titleCheck.error }, { status: 400 });
    }
    updates.title = titleCheck.title;
  }

  if ("is_open" in body) {
    if (typeof body.is_open !== "boolean") {
      return NextResponse.json(
        { error: "is_open must be a boolean." },
        { status: 400 },
      );
    }
    updates.is_open = body.is_open;
  }

  const { supabase, user } = auth;

  const { data: existing, error: fetchError } = await supabase
    .from("experiences")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (fetchError) {
    console.error("PATCH /api/experiences/[id] fetch error:", fetchError);
    return NextResponse.json(
      { error: "Could not load experience." },
      { status: 500 },
    );
  }

  if (
    !existing ||
    !verifyRowOwnership(existing as Record<string, unknown>, user.id)
  ) {
    return NextResponse.json(
      { error: "Experience not found." },
      { status: 404 },
    );
  }

  const { data: updated, error } = await supabase
    .from("experiences")
    .update(updates)
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) {
    console.error("PATCH /api/experiences/[id] update error:", error);
    return NextResponse.json(
      { error: "Could not update experience. Please try again." },
      { status: 500 },
    );
  }

  if (!updated) {
    return NextResponse.json(
      { error: "Experience not found." },
      { status: 404 },
    );
  }

  return NextResponse.json({ experience: updated });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const auth = await requireApiUser();
  if (!auth.ok) {
    return auth.response;
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return NextResponse.json({ error: "Invalid id." }, { status: 400 });
  }

  const { supabase, user } = auth;

  const { data: existing, error: fetchError } = await supabase
    .from("experiences")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (fetchError) {
    console.error("DELETE /api/experiences/[id] fetch error:", fetchError);
    return NextResponse.json(
      { error: "Could not load experience." },
      { status: 500 },
    );
  }

  if (
    !existing ||
    !verifyRowOwnership(existing as Record<string, unknown>, user.id)
  ) {
    return NextResponse.json(
      { error: "Experience not found." },
      { status: 404 },
    );
  }

  try {
    await removeExperienceFiles(user.id, existing);
  } catch (err) {
    console.error("Failed to delete storage files:", err);
    return NextResponse.json(
      { error: "Could not remove stored files. Please try again." },
      { status: 500 },
    );
  }

  const { error: deleteError } = await supabase
    .from("experiences")
    .delete()
    .eq("id", id);

  if (deleteError) {
    console.error("DELETE /api/experiences/[id] delete error:", deleteError);
    return NextResponse.json(
      { error: "Could not delete experience. Please try again." },
      { status: 500 },
    );
  }

  return NextResponse.json({ deleted: true });
}
