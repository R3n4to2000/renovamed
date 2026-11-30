import { describe, expect, it } from "vitest";
import { assertDisposableTestDatabase } from "../disposable-db-guard";

const safe = {
  APP_ENV: "test", AUTH_MODE: "development",
  DATABASE_URL: "postgresql://app_runtime:test@localhost:5432/renovamed_ci",
  MIGRATE_DATABASE_URL: "postgresql://app_migrator:test@localhost:5432/renovamed_ci",
};

describe("proteção do banco descartável", () => {
  it("aceita somente roles e banco locais de teste", () => expect(() => assertDisposableTestDatabase(safe)).not.toThrow());
  it("rejeita staging, host remoto, banco de produção e URLs divergentes", () => {
    for (const env of [
      { ...safe, APP_ENV: "staging" },
      { ...safe, MIGRATE_DATABASE_URL: safe.MIGRATE_DATABASE_URL.replace("localhost", "db.supabase.co") },
      { ...safe, DATABASE_URL: safe.DATABASE_URL.replace("renovamed_ci", "postgres") },
      { ...safe, DATABASE_URL: safe.DATABASE_URL.replace("renovamed_ci", "renovamed_test") },
    ]) expect(() => assertDisposableTestDatabase(env)).toThrow();
  });
});
