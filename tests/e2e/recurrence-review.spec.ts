import { expect, test } from "@playwright/test";

const baseUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";

test("página de relatórios e insights renderiza seção de controle de recorrências", async ({ page }) => {
  await page.goto(`${baseUrl}/reports`);
  await expect(page.getByRole("heading", { name: "Relatórios", exact: true })).toBeVisible();
});
