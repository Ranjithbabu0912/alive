import { NextResponse } from "next/server";
import { validateTitle, verifyRowOwnership } from "@/lib/experiences";
import {
  removeExperienceFiles,
  requireApiUser,
} from "@/lib/experience-server";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  const auth = await requireApiUser();
  if (!auth.ok) {
    return auth.response;
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json(
      { error: "Missing experience id." },
      { status: 400 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 },
    );
  }

  const titleCheck = validateTitle(body.title);
  if (!titleCheck.ok) {
    return NextResponse.json({ error: titleCheck.error }, { status: 400 });
  }

  const { supabase } = auth;

  const { data: updated, error } = await supabase
    .from("experiences")
    .update({ title: titleCheck.title })
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: "Could not rename experience. Please try again." },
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
  if (!id) {
    return NextResponse.json(
      { error: "Missing experience id." },
      { status: 400 },
    );
  }

  const { supabase, user } = auth;

  const { data: existing, error: fetchError } = await supabase
    .from("experiences")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (fetchError) {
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
    return NextResponse.json(
      { error: "Could not delete experience. Please try again." },
      { status: 500 },
    );
  }

  return NextResponse.json({ deleted: true });
}
