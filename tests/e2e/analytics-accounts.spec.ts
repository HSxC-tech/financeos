import { expect, test } from "@playwright/test";

const baseUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";

for (const viewport of [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
]) {
  test(`contas exibem comparação e dashboard individual em ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto(`${baseUrl}/accounts`);

    await expect(page.getByRole("heading", { name: "Contas ativas" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Comparação entre contas" })).toBeVisible();
    await expect(page.getByRole("table", { name: "G07 - comparação entre contas no mesmo período" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Transferências recebidas" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Evolução do saldo" })).toBeVisible();

    const dashboardLink = page.getByRole("link", { name: "Ver dashboard" }).first();
    await dashboardLink.focus();
    await expect(dashboardLink).toBeFocused();
    await dashboardLink.click();
    await expect(page).toHaveURL(/\/accounts\/[^/?]+$/);
    await expect(page.getByText("Saldo de abertura")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("Transferências enviadas")).toBeVisible();
    await expect(page.getByText("Transferências recebidas")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Evolução do saldo" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Gastos por categoria", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Abrir tabela de saldos" }).click();
    await expect(page.getByRole("table")).toBeVisible();
    await page.screenshot({ path: `test-results/analytics-accounts-${viewport.name}.png`, fullPage: true });
  });
}
