import { expect, test } from "@playwright/test";

const appUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";

test("primary pages render the shared heading and keyboard-accessible help", async ({ page }) => {
  await page.goto(`${appUrl}/dashboard`);
  await expect(page.getByRole("heading", { name: "Dashboard", exact: true })).toBeVisible();
  const help = page.getByText("Sobre esta página", { exact: true });
  await help.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Os indicadores mostram apenas movimentações confirmadas do período.")).toBeVisible();

  await page.goto(`${appUrl}/imports`);
  await expect(page.getByRole("heading", { name: "Importar extrato", exact: true })).toBeVisible();
  await expect(page.getByText("Envie um extrato, revise as linhas e confirme somente o que deve entrar no controle.")).toBeVisible();
});
