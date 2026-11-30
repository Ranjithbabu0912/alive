import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

type CookieStore = Awaited<ReturnType<typeof cookies>>;

function buildServerClient(cookieStore: CookieStore) {
  return createServerClient(supabaseUrl!, supabaseKey!, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // The `setAll` method was called from a Server Component.
          // This can be ignored if proxy refreshes user sessions.
        }
      },
    },
  });
}

export function createClient(cookieStore: CookieStore): ReturnType<typeof createServerClient>;
export function createClient(): Promise<ReturnType<typeof createServerClient>>;
export function createClient(cookieStoreArg?: CookieStore) {
  if (cookieStoreArg) {
    return buildServerClient(cookieStoreArg);
  }
  return cookies().then(buildServerClient);
}
