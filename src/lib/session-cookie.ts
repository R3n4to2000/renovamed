import { cookies } from "next/headers";
import { resolveAppContext, type HttpResolvedContext } from "@/lib/http-context";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { supabaseAuthEnabled } from "@/lib/supabase/config";

export const SESSION_COOKIE_NAME = "renovamed_session";
export const loginRoute = () => supabaseAuthEnabled() ? "/login" : "/dev-login";

/**
 * Adapta o mecanismo de sessão (Bearer token) para o modelo de cookies do
 * App Router em Server Components/Actions. Reaproveita INTEGRALMENTE
 * `resolveAppContext` — a verificação de assinatura é a mesma; só a
 * origem do token (cookie em vez de header Authorization) muda.
 */
export async function getServerAppContext(): Promise<HttpResolvedContext | null> {
  if (supabaseAuthEnabled()) {
    try {
      const supabase = await createSupabaseServerClient();
      const { data: verified } = await supabase.auth.getUser();
      if (!verified.user) return null;
      const { data: session } = await supabase.auth.getSession();
      if (!session.session?.access_token) return null;
      return await resolveAppContext(new Headers({ authorization: `Bearer ${session.session.access_token}` }));
    } catch {
      return null;
    }
  }
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    return await resolveAppContext(new Headers({ authorization: `Bearer ${token}` }));
  } catch {
    return null;
  }
}
