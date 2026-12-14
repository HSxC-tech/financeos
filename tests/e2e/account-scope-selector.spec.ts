import { expect, test } from "@playwright/test";

const appUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";

test("persists a selected account scope in the dashboard URL", async ({ page }) => {
  await page.goto(`${appUrl}/dashboard`);

  const selector = page.getByRole("group", { name: "Contas incluídas" });
  const checkboxes = selector.getByRole("checkbox");
  await expect(checkboxes).toHaveCount(3);
  await expect(checkboxes.nth(0)).toBeChecked();

  await checkboxes.nth(1).click();
  await expect(page).toHaveURL(/\/dashboard\?accounts=/);
  await expect(selector.getByText("1 conta selecionada", { exact: true })).toBeVisible();
  await expect(checkboxes.nth(0)).not.toBeChecked();

  await page.reload();
  await expect(page).toHaveURL(/\/dashboard\?accounts=/);
  await expect(checkboxes.nth(1)).not.toBeChecked();

  await checkboxes.nth(0).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(checkboxes.nth(0)).toBeChecked();
  await expect(selector.getByText("Todas as contas selecionadas", { exact: true })).toBeVisible();
});
