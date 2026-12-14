import { expect, test } from "@playwright/test";

const appUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";

test("opens an individual account dashboard from the account list", async ({ page }) => {
  await page.goto(`${appUrl}/accounts`);
  const dashboardLink = page.getByRole("link", { name: "Ver dashboard" }).first();
  await expect(dashboardLink).toBeVisible();
  await dashboardLink.click();

  await expect(page).toHaveURL(/\/accounts\/[^/?]+$/);
  await expect(page.getByText("Saldo atual", { exact: true })).toBeVisible();
  await expect(page.getByText("Transferências enviadas", { exact: true })).toBeVisible();
  await expect(page.getByText("Transferências recebidas", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Voltar para contas" })).toBeVisible();
});

test("does not expose an account outside the current user scope", async ({ page }) => {
  const response = await page.goto(`${appUrl}/accounts/conta-inexistente-ou-externa`);
  expect(response?.status()).toBe(404);
});
