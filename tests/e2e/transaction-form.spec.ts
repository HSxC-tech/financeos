import { expect, test } from "@playwright/test";

const appUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";

test("shows a PT-BR transaction form separate from transfers", async ({ page }) => {
  await page.goto(`${appUrl}/transactions`);
  await expect(page.locator("#transaction-description")).toHaveAttribute("placeholder", "Ex.: PIX para iFood");
  
  // Movimentação is inside <details> - must expand it first
  await page.locator("summary").filter({ hasText: "Controles avançados" }).click();
  await expect(page.getByLabel("Movimentação")).toBeVisible();
  
  await expect(page.getByLabel(/Observações/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Transferir entre contas" })).toBeVisible();
  await expect(page.getByText("EXPENSE", { exact: true })).toHaveCount(0);
  await expect(page.getByText("INCOME", { exact: true })).toHaveCount(0);
});
