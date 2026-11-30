export function supabaseAuthEnabled(): boolean {
  return process.env.NODE_ENV === "production" ||
    process.env.APP_ENV === "staging" || process.env.APP_ENV === "production" ||
    process.env.AUTH_MODE === "supabase";
}

export function supabaseCredentials(): [string, string] {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key || new URL(url).protocol !== "https:") {
    throw new Error("SUPABASE_URL HTTPS e SUPABASE_ANON_KEY são obrigatórios");
  }
  return [url, key];
}
