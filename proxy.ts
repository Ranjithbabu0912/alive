import { type NextRequest } from "next/server";
import { updateSession } from "@/utils/supabase/middleware";

export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|ar-test/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|html|mp4|mind|ico)$).*)",
  ],
};
