import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  use: { ...devices["Desktop Chrome"], baseURL: "http://127.0.0.1:3400" },
  webServer: {
    command: "npm run dev -- --webpack --hostname 127.0.0.1 --port 3400",
    url: "http://127.0.0.1:3400/login",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: { APP_ENV: "test", AUTH_MODE: "development" },
  },
  reporter: process.env.CI ? "github" : "list",
});
