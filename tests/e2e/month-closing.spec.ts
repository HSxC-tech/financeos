import { expect, test } from "@playwright/test";
const appUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";
test("user explicitly closes the current month and sees its immutable version", async ({ page }) => {
  await page.goto(`${appUrl}/reports`);
  await expect(page.getByRole("heading", { name: "Relatórios", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Fechar mês" }).click();
  await expect(page.getByText(/Versão fechada:/)).toBeVisible();
});
