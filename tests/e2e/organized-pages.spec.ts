import { expect, test } from "@playwright/test";

const appUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";

test("uses dedicated pages for budgets, goals and monthly closing", async ({ page }) => {
  await page.goto(`${appUrl}/budgets`);
  await expect(page.getByRole("heading", { name: "Orçamentos", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Orçamentos" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByLabel("Mês exibido")).toBeVisible();
  await expect(page.getByRole("button", { name: "Salvar orçamento" })).toBeVisible();

  await page.goto(`${appUrl}/settings`);
  await expect(page.getByRole("button", { name: /orçamento/i })).toHaveCount(0);

  await page.goto(`${appUrl}/reports`);
  await expect(page.getByRole("button", { name: /Salvar orçamento|Atualizar orçamento/i })).toHaveCount(0);

  await page.goto(`${appUrl}/goals`);
  await expect(page.getByRole("heading", { name: "Metas" })).toBeVisible();
  await expect(page.getByLabel("Prazo opcional")).toBeVisible();

  await page.goto(`${appUrl}/closing`);
  await expect(page.getByRole("heading", { name: "Fechamento mensal" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Fechar mês" })).toBeVisible();
});
