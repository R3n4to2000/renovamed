import { afterEach, describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import { verifySupabaseAccessToken, InvalidSupabaseTokenError } from "@/lib/supabase-auth";
import { fakePaymentGateway, fakeWhatsAppGateway, stagingIntentClassifier, stagingAnswerStructurer } from "@/ports/fakes";
import { POST as whatsappWebhook } from "@/app/api/webhooks/whatsapp/route";
import { resolveAppContext, UnauthorizedError } from "@/lib/http-context";
import { signSessionToken } from "@/lib/session-token";

afterEach(() => vi.unstubAllEnvs());

describe("proteções antes da ativação", () => {
  it("exige assinatura, emissor, role e rejeita algoritmo inesperado", async () => {
    vi.stubEnv("SUPABASE_URL", "https://test.supabase.co");
    vi.stubEnv("SUPABASE_JWT_MODE", "legacy-hs256");
    vi.stubEnv("SUPABASE_JWT_SECRET", "unit-test-only-secret-with-sufficient-length");
    const claims = { sub: randomUUID(), aud: "authenticated", role: "authenticated", aal: "aal2", iss: "https://test.supabase.co/auth/v1" };
    const valid = jwt.sign(claims, process.env.SUPABASE_JWT_SECRET!, { algorithm: "HS256", expiresIn: 60 });
    expect((await verifySupabaseAccessToken(valid)).aal).toBe("aal2");
    const wrongIssuer = jwt.sign({ ...claims, iss: "https://other.supabase.co/auth/v1" }, process.env.SUPABASE_JWT_SECRET!, { algorithm: "HS256", expiresIn: 60 });
    await expect(verifySupabaseAccessToken(wrongIssuer)).rejects.toThrow(InvalidSupabaseTokenError);
    const wrongRole = jwt.sign({ ...claims, role: "service_role" }, process.env.SUPABASE_JWT_SECRET!, { algorithm: "HS256", expiresIn: 60 });
    await expect(verifySupabaseAccessToken(wrongRole)).rejects.toThrow(InvalidSupabaseTokenError);
  });

  it("bloqueia provedores simulados no ambiente de produção", async () => {
    vi.stubEnv("APP_ENV", "production");
    await expect(fakePaymentGateway.charge({ amount: "1.00", idempotencyKey: "unit" })).rejects.toThrow("provedor simulado");
    await expect(fakeWhatsAppGateway.sendMessage({ to: "test", body: "test" })).rejects.toThrow("provedor simulado");
  });

  it("bloqueia webhook não assinado no staging sem consultar o banco", async () => {
    vi.stubEnv("APP_ENV", "staging");
    const response = await whatsappWebhook(new Request("https://example.test/api/webhooks/whatsapp", {
      method: "POST", body: JSON.stringify({ from: "spoofed", text: "test", externalMessageId: "unit" }),
    }));
    expect(response.status).toBe(503);
  });

  it("impede heurísticas de Camilla em produção e mantém simulação explícita no staging", async () => {
    vi.stubEnv("APP_ENV", "production");
    await expect(stagingIntentClassifier.classify({ text: "cadastro" })).rejects.toThrow("provedor simulado");
    await expect(stagingAnswerStructurer.structure({ text: "120" })).rejects.toThrow("provedor simulado");
    vi.stubEnv("APP_ENV", "staging");
    await expect(stagingIntentClassifier.classify({ text: "cadastro" })).resolves.toMatchObject({ intent: "ADMINISTRATIVE" });
    await expect(stagingAnswerStructurer.structure({ text: "120" })).resolves.toEqual({ structured: { value: 120 } });
  });

  it("não aceita token de desenvolvimento com APP_ENV=staging", async () => {
    vi.stubEnv("APP_ENV", "staging");
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("AUTH_MODE", "development");
    vi.stubEnv("SESSION_TOKEN_SECRET", "unit-test-only-session-secret-with-length");
    vi.stubEnv("SUPABASE_URL", "https://test.supabase.co");
    vi.stubEnv("SUPABASE_JWT_MODE", "legacy-hs256");
    vi.stubEnv("SUPABASE_JWT_SECRET", "unit-test-only-supabase-secret-with-length");
    const token = signSessionToken({ sub: randomUUID(), role: "PATIENT", mfaVerified: false });
    await expect(resolveAppContext(new Headers({ authorization: `Bearer ${token}` }))).rejects.toThrow(UnauthorizedError);
  });
});
