import { expect, test } from "@playwright/test";

test("reports displays accessible analytic rankings and source drill-down", async ({ page }) => {
  await page.goto((process.env.E2E_BASE_URL || "http://127.0.0.1:3001") + "/reports?start=2026-06-01&end=2026-06-30");
  await expect(page.getByRole("heading", { name: "Maiores estabelecimentos" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Gastos por categoria" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Evolução mensal por categoria" })).toBeVisible();
  const sourceLink = page.getByRole("link", { name: /Ver \d+ transação/ }).first();
  if (await sourceLink.count()) await expect(sourceLink).toHaveAttribute("href", /\/transactions\?ids=/);
});
