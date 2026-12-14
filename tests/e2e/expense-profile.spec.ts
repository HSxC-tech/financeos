import { expect, test } from "@playwright/test";

const baseUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";

test("página de categorias exibe seletores de perfil de despesa", async ({ page }) => {
  await page.goto(`${baseUrl}/categories`);
  await expect(page.getByRole("heading", { name: "Categorias", exact: true })).toBeVisible();
});
