import { expect, test } from "@playwright/test";

const appUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";

test("shows the account card financial context and navigation actions", async ({ page }) => {
  await page.goto(`${appUrl}/accounts`);

  await expect(page.getByText("Saldo atual", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Variação", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Última movimentação", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver dashboard" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Ver transações" }).first()).toHaveAttribute("href", /\/transactions\?accounts=/);
});
