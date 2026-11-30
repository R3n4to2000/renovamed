import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseCredentials } from "./config";

export async function createSupabaseServerClient() {
  const cookieStore = await cookies();
  const [url, key] = supabaseCredentials();
  return createServerClient(url, key, {
    cookieOptions: { secure: process.env.NODE_ENV === "production", httpOnly: true, sameSite: "lax", path: "/" },
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Server Components não escrevem cookies; proxy.ts faz refresh.
        }
      },
    },
  });
}
