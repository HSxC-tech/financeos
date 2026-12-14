import { expect, test } from "@playwright/test";

const appUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";

test("marks only the current navigation item as active", async ({ page }) => {
  await page.goto(`${appUrl}/accounts`);

  await expect(page.getByRole("link", { name: "Contas", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("link", { name: "Dashboard", exact: true })).not.toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("navigation", { name: "Navegação principal" })).toBeVisible();
});

test("opens the mobile navigation with grouped links", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${appUrl}/dashboard`);

  await page.getByRole("button", { name: "Abrir menu" }).click();
  const mobileMenu = page.getByRole("button", { name: "Fechar menu" }).locator("xpath=ancestor::aside");
  await expect(mobileMenu.getByRole("navigation", { name: "Navegação principal" })).toBeVisible();
  await expect(mobileMenu.getByRole("heading", { name: "Movimentações" })).toBeVisible();
  await expect(mobileMenu.getByRole("link", { name: "Importar extrato", exact: true })).toBeVisible();
  await expect(mobileMenu.getByText("Em breve", { exact: true })).toBeVisible();
});
