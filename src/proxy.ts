import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseAuthEnabled, supabaseCredentials } from "@/lib/supabase/config";

export async function proxy(request: NextRequest) {
  if (!supabaseAuthEnabled()) return NextResponse.next({ request });
  const [url, key] = supabaseCredentials();
  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookieOptions: { secure: true, httpOnly: true, sameSite: "lax", path: "/" },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([name, value]) => response.headers.set(name, value));
      },
    },
  });
  await supabase.auth.getClaims();
  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/medico/:path*", "/paciente/:path*", "/auth/:path*", "/cadastro/:path*", "/login", "/recuperar-senha"],
};
