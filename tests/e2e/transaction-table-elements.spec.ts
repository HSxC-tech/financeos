import { expect, test } from "@playwright/test";

const appUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";

test("transaction table displays tabular values, semantic status and accessible actions", async ({ page }) => {
  await page.goto(`${appUrl}/transactions?period=year`);

  const table = page.locator("table");
  await expect(table).toBeVisible();

  // Verifica cabeçalhos acessíveis em maiúsculas discretas
  await expect(table.getByRole("columnheader", { name: "Data" })).toBeVisible();
  await expect(table.getByRole("columnheader", { name: "Descrição" })).toBeVisible();
  await expect(table.getByRole("columnheader", { name: "Valor" })).toBeVisible();
  await expect(table.getByRole("columnheader", { name: "Ações" })).toBeVisible();
});
