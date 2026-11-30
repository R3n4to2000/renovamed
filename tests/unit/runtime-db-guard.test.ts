import { afterEach, describe, expect, it, vi } from "vitest";
import { runtimeConnection } from "@/lib/db";
import { supabaseAuthEnabled } from "@/lib/supabase/config";

afterEach(() => vi.unstubAllEnvs());

describe("guardas do runtime remoto", () => {
  it("recusa role de migration no DATABASE_URL de staging", () => {
    vi.stubEnv("APP_ENV", "staging");
    vi.stubEnv("DATABASE_URL", "postgresql://app_migrator:synthetic@pooler.example.com:5432/postgres");
    expect(() => runtimeConnection()).toThrow(/app_runtime/);
  });

  it("recusa runtime sem CA de TLS verificado", () => {
    vi.stubEnv("APP_ENV", "production");
    vi.stubEnv("DATABASE_URL", "postgresql://app_runtime:synthetic@pooler.example.com:5432/postgres");
    vi.stubEnv("SUPABASE_DB_CA_CERT_BASE64", "");
    expect(() => runtimeConnection()).toThrow(/CA_CERT/);
  });

  it("força Auth Supabase em staging mesmo com AUTH_MODE incorreto", () => {
    vi.stubEnv("APP_ENV", "staging");
    vi.stubEnv("AUTH_MODE", "development");
    expect(supabaseAuthEnabled()).toBe(true);
  });
});
