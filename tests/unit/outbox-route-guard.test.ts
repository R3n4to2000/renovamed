import { afterEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/internal/outbox/route";

const prior = {
  CRON_SECRET: process.env.CRON_SECRET,
  APP_ENV: process.env.APP_ENV,
  OUTBOX_SIMULATION_ENABLED: process.env.OUTBOX_SIMULATION_ENABLED,
};
afterEach(() => {
  for (const [key, value] of Object.entries(prior)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("dispatcher interno", () => {
  it("nega chamada sem segredo mesmo em staging", async () => {
    process.env.CRON_SECRET = "synthetic-test-secret-at-least-32-characters";
    process.env.APP_ENV = "staging";
    process.env.OUTBOX_SIMULATION_ENABLED = "true";
    const response = await POST(new Request("http://localhost/api/internal/outbox", { method: "POST" }));
    expect(response.status).toBe(401);
  });

  it("permanece fechado em produção mesmo com segredo válido", async () => {
    const secret = "synthetic-test-secret-at-least-32-characters";
    process.env.CRON_SECRET = secret;
    process.env.APP_ENV = "production";
    process.env.OUTBOX_SIMULATION_ENABLED = "true";
    const response = await POST(new Request("http://localhost/api/internal/outbox", {
      method: "POST",
      headers: { authorization: `Bearer ${secret}` },
    }));
    expect(response.status).toBe(503);
  });
});
