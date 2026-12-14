import { expect, test } from "@playwright/test";

const baseUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";

test("fronteiras de autenticação carregam corretamente no app", async ({ page }) => {
  test.setTimeout(30_000);
  const routes = ["/dashboard", "/accounts", "/categories", "/transactions", "/reports"];
  for (const route of routes) {
    const response = await page.goto(`${baseUrl}${route}`);
    expect(response?.status()).toBe(200);
  }
});
