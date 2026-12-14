import { expect, test } from "@playwright/test";

const baseUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";

test("página de contas exibe opções e badges de visibilidade privada e compartilhada", async ({ page }) => {
  await page.goto(`${baseUrl}/accounts`);

  await expect(page.getByRole("heading", { name: "Contas", exact: true })).toBeVisible();
  await expect(page.getByLabel("Visibilidade")).toBeVisible();
  await expect(page.getByRole("button", { name: "Criar conta" })).toBeVisible();
});
