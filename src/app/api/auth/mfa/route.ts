import { randomUUID } from "node:crypto";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { withContext } from "@/lib/db";
import { runAuditedCommand } from "@/lib/audited-command";
import { identityService } from "@/modules/identity/application/identity.service";

export const runtime = "nodejs";

const noStore = { "Cache-Control": "no-store" };
const reply = (body: Record<string, unknown>, status = 200) => Response.json(body, { status, headers: noStore });

async function privilegedIdentity() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const user = await withContext({ userId: null, role: "SYSTEM", correlationId: randomUUID() },
    (client) => identityService.getByAuthUserId(client, data.user.id));
  if (!user || !["DOCTOR", "ADMIN"].includes(user.role)) return null;
  return { supabase, authUserId: data.user.id, role: user.role };
}

export async function GET() {
  const identity = await privilegedIdentity();
  if (!identity) return reply({ error: "Unauthorized" }, 401);
  const { data: level } = await identity.supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (level?.currentLevel === "aal2") return reply({ complete: true, role: identity.role });
  const { data: factors, error } = await identity.supabase.auth.mfa.listFactors();
  if (error) return reply({ error: "MFA indisponível" }, 503);
  const verified = factors.totp.find((factor) => factor.status === "verified");
  if (verified) return reply({ factorId: verified.id, enrolled: true });
  const { data: enrollment, error: enrollError } = await identity.supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "Renovamed" });
  if (enrollError || !enrollment?.totp) return reply({ error: "Não foi possível iniciar MFA" }, 503);
  return reply({ factorId: enrollment.id, enrolled: false, qrCode: enrollment.totp.qr_code, secret: enrollment.totp.secret });
}

export async function POST(request: Request) {
  const allowedOrigin = process.env.APP_BASE_URL ? new URL(process.env.APP_BASE_URL).origin : null;
  if (!allowedOrigin || request.headers.get("origin") !== allowedOrigin) return reply({ error: "Forbidden" }, 403);
  const identity = await privilegedIdentity();
  if (!identity) return reply({ error: "Unauthorized" }, 401);
  const { factorId, code } = (await request.json()) as { factorId?: string; code?: string };
  if (!factorId || !/^[0-9a-f-]{36}$/i.test(factorId) || !code || !/^\d{6}$/.test(code)) return reply({ error: "Código inválido" }, 400);
  const { data: factors } = await identity.supabase.auth.mfa.listFactors();
  if (!factors?.all.some((factor) => factor.id === factorId && factor.factor_type === "totp")) return reply({ error: "Fator inválido" }, 400);
  const { data: challenge, error: challengeError } = await identity.supabase.auth.mfa.challenge({ factorId });
  if (challengeError || !challenge) return reply({ error: "Challenge falhou" }, 400);
  const { error: verifyError } = await identity.supabase.auth.mfa.verify({ factorId, challengeId: challenge.id, code });
  if (verifyError) return reply({ error: "Verificação falhou" }, 400);
  const { data: level } = await identity.supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (level?.currentLevel !== "aal2") return reply({ error: "Sessão ainda não está em aal2" }, 403);
  await runAuditedCommand({ userId: null, role: "SYSTEM", correlationId: randomUUID(), origin: "mfa-enrollment" },
    { action: "MFA_TOTP_VERIFIED", entityType: "User" }, async (client) => {
      const { rows } = await client.query<{ id: string }>(
        `UPDATE users SET mfa_enabled = true WHERE auth_user_id = $1 AND role IN ('DOCTOR','ADMIN') RETURNING id`,
        [identity.authUserId]
      );
      if (!rows[0]) throw new Error("Vínculo privilegiado não encontrado");
      return { result: rows[0].id, entityId: rows[0].id };
    });
  return reply({ complete: true, role: identity.role });
}
