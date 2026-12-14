import { expect, test } from "@playwright/test";

const appUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";

test("persists transaction filters, resets page on submit, and exports the filtered CSV", async ({ page }) => {
  await page.goto(`${appUrl}/transactions?period=custom&from=2026-06-01&to=2026-06-30&q=teste&page=4&pageSize=50`);
  await expect(page.getByLabel("Período")).toHaveValue("custom");
  await expect(page.getByLabel("De", { exact: true })).toHaveValue("2026-06-01");
  await expect(page.getByLabel("Até", { exact: true })).toHaveValue("2026-06-30");
  await expect(page.getByLabel("Buscar")).toHaveValue("teste");

  const exportLink = page.getByRole("link", { name: "Exportar transações filtradas" });
  await expect(exportLink).toHaveAttribute("href", /period=custom/);
  await expect(exportLink).toHaveAttribute("href", /from=2026-06-01/);
  await expect(exportLink).toHaveAttribute("href", /to=2026-06-30/);
  await expect(exportLink).toHaveAttribute("href", /q=teste/);
  await expect(exportLink).not.toHaveAttribute("href", /page=/);

  const nextLink = page.getByRole("link", { name: "Próxima" });
  await expect(nextLink).toHaveAttribute("href", /period=custom/);
  await expect(nextLink).toHaveAttribute("href", /pageSize=50/);

  const response = await page.request.get(`${appUrl}${await exportLink.getAttribute("href")}`);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("text/csv");

  await page.getByLabel("Período").selectOption("year");
  await page.getByRole("button", { name: "Filtrar" }).click();
  await expect(page).toHaveURL(/period=year/);
  await expect(page).not.toHaveURL(/page=4/);
});
