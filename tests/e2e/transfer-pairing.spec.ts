import { expect, test } from "@playwright/test";

const appUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

test("user creates a paired transfer between two accounts", async ({ page }) => {
  const description = `Transferencia E2E ${suffix}`;
  await page.goto(`${appUrl}/transactions`);
  const form = page.getByRole("heading", { name: "Transferir entre contas" }).locator("xpath=ancestor::form");
  await form.locator('select[name="sourceAccountId"]').selectOption({ index: 0 });
  await form.locator('select[name="destinationAccountId"]').selectOption({ index: 1 });
  await form.locator('input[name="amount"]').fill("17.25");
  await form.locator('input[name="description"]').fill(description);
  await form.getByRole("button", { name: "Transferir" }).click();
  await expect(page.getByRole("table")).toContainText(description);
  await expect(page.getByRole("table")).toContainText("Transferência");
});
