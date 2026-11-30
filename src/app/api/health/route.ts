import { withContext } from "@/lib/db";

/**
 * Healthcheck — usado por orquestradores de staging/produção para saber se
 * a aplicação está operacional. Nunca expõe segredo, nunca expõe dado de
 * paciente — só sinais operacionais agregados.
 */
export async function GET(): Promise<Response> {
  const checks: Record<string, boolean | string> = {};
  let healthy = true;

  try {
    const dbCheck = await withContext({ userId: null, role: "SYSTEM", correlationId: "healthcheck" }, (client) =>
      client.query("SELECT 1 AS ok").then((r) => r.rows[0].ok === 1)
    );
    checks.database = dbCheck;
  } catch {
    checks.database = false;
    healthy = false;
  }

  checks.authMode = process.env.AUTH_MODE === "supabase" ? "supabase" : "development";
  if ((process.env.NODE_ENV === "production" || process.env.APP_ENV === "staging" || process.env.APP_ENV === "production") && checks.authMode !== "supabase") {
    checks.authModeSafe = false;
    healthy = false;
  } else {
    checks.authModeSafe = true;
  }

  if (process.env.NODE_ENV === "production" || process.env.APP_ENV === "staging" || process.env.APP_ENV === "production") {
    const appEnv = process.env.APP_ENV;
    const jwtMode = process.env.SUPABASE_JWT_MODE ?? "jwks";
    const currentKey = process.env[`FIELD_ENCRYPTION_KEY_V${process.env.FIELD_ENCRYPTION_KEY_CURRENT_VERSION ?? "1"}`] ?? process.env.FIELD_ENCRYPTION_KEY;
    const keyValid = !!currentKey && Buffer.from(currentKey, "base64").length === 32;
    const configSafe = (appEnv === "staging" || appEnv === "production") &&
      !!process.env.SUPABASE_URL?.startsWith("https://") &&
      (jwtMode === "jwks" || (jwtMode === "legacy-hs256" && !!process.env.SUPABASE_JWT_SECRET && !process.env.SUPABASE_JWT_SECRET.startsWith("CHANGE_ME"))) &&
      keyValid && !!process.env.FIELD_HASH_SECRET && process.env.FIELD_HASH_SECRET.length >= 32;
    checks.configSafe = configSafe;
    // Nenhum adapter real de pagamento/comunicação/prescrição está conectado.
    checks.providersReady = appEnv !== "production";
    if (!configSafe || appEnv === "production") healthy = false;
  }

  try {
    const schemaReady = await withContext({ userId: null, role: "SYSTEM", correlationId: "healthcheck" }, async (client) => {
      const { rows } = await client.query<{ ready: boolean }>(
        `SELECT to_regclass('public.outbox_events') IS NOT NULL
          AND EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public'
            AND tablename = 'conversations' AND policyname = 'conversations_write'
            AND with_check LIKE '%fn_doctor_has_patient%') AS ready`
      );
      return rows[0]?.ready === true;
    });
    checks.migrationsApplied = schemaReady;
    if (!schemaReady) healthy = false;
  } catch {
    checks.migrationsApplied = false;
    healthy = false;
  }

  return Response.json({ healthy, checks, timestamp: new Date().toISOString() }, { status: healthy ? 200 : 503 });
}
