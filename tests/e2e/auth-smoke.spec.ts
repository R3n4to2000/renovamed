import { expect, test } from "@playwright/test";

test("cadastro público oferece somente conta de paciente", async ({ page }) => {
  await page.goto("/cadastro");
  await expect(page.getByRole("heading", { name: "Criar conta de paciente" })).toBeVisible();
  await expect(page.getByLabel("E-mail")).toBeVisible();
  await expect(page.getByLabel("Senha")).toBeVisible();
  await expect(page.getByText("Contas de médicos e administradores")).toBeVisible();
  await expect(page.getByRole("combobox")).toHaveCount(0);
});

test("login e recuperação de senha apresentam os formulários", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("button", { name: "Entrar" })).toBeVisible();
  await page.getByRole("link", { name: "Esqueci a senha" }).click();
  await expect(page.getByRole("heading", { name: "Recuperar senha" })).toBeVisible();
});

test("página protegida não mostra dashboard sem sessão", async ({ page }) => {
  await page.goto("/paciente/dashboard");
  await expect(page).toHaveURL(/\/dev-login$/);
  await expect(page.getByRole("heading", { name: /Dev Login/ })).toBeVisible();
});

test("dispatcher recusa chamadas sem autenticação", async ({ request }) => {
  const response = await request.post("/api/internal/outbox");
  expect(response.status()).toBe(401);
});
