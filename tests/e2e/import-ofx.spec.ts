import { expect, test } from "@playwright/test";

const baseUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";

test("página de importações exibe a área de upload de extratos", async ({ page }) => {
  await page.goto(`${baseUrl}/imports`);
  await expect(page.getByRole("heading", { name: "Importar extrato" })).toBeVisible();
});
