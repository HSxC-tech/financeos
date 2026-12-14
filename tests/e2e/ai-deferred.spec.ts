import { expect, test } from "@playwright/test";

const appUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";
test("marks AI as deferred without exposing an active financial action", async ({ page }) => {
  await page.goto(`${appUrl}/ai`);
  await expect(page.getByRole("heading", { name: "IA — Em breve" })).toBeVisible();
  await expect(page.getByText("Esta área será disponibilizada")).toBeVisible();
  await expect(page.locator("main").getByRole("button", { name: /Criar|Adicionar|Importar|Salvar/i })).toHaveCount(0);
});
