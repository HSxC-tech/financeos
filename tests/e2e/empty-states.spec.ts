import { expect, test } from "@playwright/test";

const appUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";

test("dashboard and transactions explain empty data and provide a next action", async ({ page }) => {
  await page.goto(`${appUrl}/dashboard`);
  const dashboardEmptyState = page.getByRole("heading", { name: "Ainda não há movimentações neste período" }).locator("xpath=ancestor::section");
  await expect(dashboardEmptyState).toBeVisible();
  await expect(dashboardEmptyState.getByRole("link", { name: "Cadastrar transação" })).toHaveAttribute("href", "/transactions");

  await page.goto(`${appUrl}/transactions`);
  const transactionEmptyState = page.getByRole("heading", { name: "Nenhuma transação encontrada" }).locator("xpath=ancestor::section");
  await expect(transactionEmptyState).toBeVisible();
  await expect(transactionEmptyState.getByRole("link", { name: "Importar extrato" })).toHaveAttribute("href", "/imports");
});
