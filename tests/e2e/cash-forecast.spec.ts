import { expect, test } from "@playwright/test";

const baseUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";

test("dashboard carrega os elementos de navegação e estrutura", async ({ page }) => {
  await page.goto(`${baseUrl}/dashboard`);
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
});
