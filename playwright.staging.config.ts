import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.STAGING_BASE_URL;
if (!baseURL || new URL(baseURL).protocol !== "https:") {
  throw new Error("STAGING_BASE_URL HTTPS é obrigatória para smoke remoto");
}

export default defineConfig({
  testDir: "./tests/staging-smoke",
  use: { ...devices["Desktop Chrome"], baseURL },
  reporter: "list",
});
