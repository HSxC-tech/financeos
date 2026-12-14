import { expect, test } from "@playwright/test";

const baseUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";

test("página de dívidas e financiamentos exibe header e estado inicial", async ({ page }) => {
  await page.goto(`${baseUrl}/debts`);
  await expect(page.getByRole("heading", { name: "Dívidas e financiamentos", exact: true })).toBeVisible();
});
