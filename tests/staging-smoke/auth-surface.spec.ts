import { expect, test } from "@playwright/test";

test("login protegido está disponível sem alterar dados", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Entrar no Renovamed" })).toBeVisible();
});

test("dev-login permanece indisponível em staging", async ({ request }) => {
  const response = await request.post("/api/dev-login", {
    data: { email: "smoke@example.invalid" },
  });
  expect(response.status()).toBe(403);
});
