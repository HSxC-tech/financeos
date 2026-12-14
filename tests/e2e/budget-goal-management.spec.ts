import { expect, test } from "@playwright/test";

const appUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

test("user creates, updates and removes a monthly budget before managing a goal", async ({ page }) => {
  await page.goto(`${appUrl}/budgets`);
  await expect(page.getByRole("heading", { name: "Orçamentos", exact: true })).toBeVisible();
  const budgetForm = page.getByRole("button", { name: "Salvar orçamento" }).locator("xpath=ancestor::form");
  await budgetForm.locator('input[name="limit"]').fill("321.50");
  await budgetForm.getByRole("button", { name: "Salvar orçamento" }).click();
  await expect(page.getByText(/R\$\s*0,00 de R\$\s*321,50/)).toBeVisible();

  const updateForm = page.getByRole("button", { name: "Atualizar" }).first().locator("xpath=ancestor::form");
  await updateForm.locator('input[name="limit"]').fill("450");
  await updateForm.getByRole("button", { name: "Atualizar" }).click();
  await expect(page.getByText(/R\$\s*0,00 de R\$\s*450,00/)).toBeVisible();
  await page.getByRole("button", { name: "Remover" }).first().click();

  await page.goto(`${appUrl}/goals`);
  const goalName = `Meta E2E ${suffix}`;
  const goalForm = page.getByRole("button", { name: "Criar meta" }).locator("xpath=ancestor::form");
  await goalForm.locator('input[name="name"]').fill(goalName);
  await goalForm.locator('input[name="targetAmount"]').fill("100");
  await goalForm.getByRole("button", { name: "Criar meta" }).click();
  const goal = page.getByRole("heading", { name: goalName }).locator("xpath=ancestor::article");
  await expect(goal).toBeVisible();
  await goal.locator('select[name="accountId"]').selectOption({ index: 1 });
  await goal.locator('input[name="amount"]').fill("25");
  await goal.getByRole("button", { name: "Adicionar aporte" }).click();
  await expect(goal).toContainText(/R\$\s*25,00 de R\$\s*100,00/);
});
