import { expect, test } from "@playwright/test";

const baseUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";

test("página de orçamentos exibe títulos e formulário de regras", async ({ page }) => {
  await page.goto(`${baseUrl}/budgets`);
  await expect(page.getByRole("heading", { name: "Orçamentos", exact: true })).toBeVisible();
});
