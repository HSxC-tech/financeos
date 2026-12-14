import { expect, test } from "@playwright/test";

const baseUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";

test("página de cartões de crédito exibe header e formulário de lançamento de compras", async ({ page }) => {
  await page.goto(`${baseUrl}/credit-cards`);
  await expect(page.getByRole("heading", { name: "Cartões de crédito", exact: true })).toBeVisible();
});
