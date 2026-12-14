import { expect, test } from "@playwright/test";

const baseUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";

for (const viewport of [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
]) {
  test(`dashboard executivo exibe dados e drill-down em ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto(`${baseUrl}/dashboard?start=2021-01-01&end=2021-01-31`);

    await expect(page.getByTestId("dashboard-filtered-transaction-count")).toHaveText("0");
    await expect(page.getByText("Ainda não há movimentações neste período")).toBeVisible();
    await expect(page.getByRole("region", { name: "Métricas executivas" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Fluxo de caixa", exact: true })).toBeVisible();
    await expect(page.getByText("Sem fluxo de caixa no período")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Evolução do saldo" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Gastos por categoria", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Orçamentos em risco" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Ver transações do período" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Ver orçamentos" })).toBeVisible();

    await page.getByRole("button", { name: "Abrir tabela de saldos" }).click();
    await expect(page.getByRole("table")).toBeVisible();
    await expect(page.getByRole("button", { name: "Voltar para evolução" })).toBeVisible();
    await page.screenshot({ path: `test-results/analytics-dashboard-${viewport.name}.png`, fullPage: true });
  });
}
