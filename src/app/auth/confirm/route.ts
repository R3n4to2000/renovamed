import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const allowedNext = new Set(["/cadastro/perfil", "/auth/update-password", "/login"]);

export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type") as EmailOtpType | null;
  const next = request.nextUrl.searchParams.get("next") || "/cadastro/perfil";
  if (!tokenHash || !type || !allowedNext.has(next)) {
    return NextResponse.redirect(new URL("/login?error=invalid", request.url));
  }
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
  if (error) return NextResponse.redirect(new URL("/login?error=invalid", request.url));
  return NextResponse.redirect(new URL(next, request.url));
}
