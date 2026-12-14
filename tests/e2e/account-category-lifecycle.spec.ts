import { expect, test } from "@playwright/test";

const appUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

test("user can create, rename, and archive an account and category", async ({ page }) => {
  const accountName = `Conta E2E ${suffix}`;
  const renamedAccount = `${accountName} Renomeada`;
  const categoryName = `Categoria E2E ${suffix}`;
  const renamedCategory = `${categoryName} Renomeada`;

  await page.goto(`${appUrl}/accounts`);
  await expect(page.getByRole("heading", { name: "Contas", exact: true })).toBeVisible();
  await page.getByLabel("Nome", { exact: true }).fill(accountName);
  await page.getByLabel("Saldo inicial").fill("12.50");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Conta criada" })).toBeVisible();
  await expect(page.getByRole("heading", { name: accountName })).toBeVisible();

  const accountRenameForm = page.getByLabel(`Novo nome de ${accountName}`).locator("xpath=ancestor::form");
  await accountRenameForm.getByLabel(`Novo nome de ${accountName}`).fill(renamedAccount);
  await accountRenameForm.getByRole("button", { name: "Renomear" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Conta renomeada" })).toBeVisible();
  await page.getByRole("heading", { name: renamedAccount }).locator("xpath=ancestor::article").getByRole("button", { name: "Arquivar" }).click();
  await expect(page.getByRole("heading", { name: "Contas arquivadas" }).locator("..")).toContainText(renamedAccount);

  await page.goto(`${appUrl}/categories`);
  await expect(page.getByRole("heading", { name: "Categorias", exact: true })).toBeVisible();
  await expect(page.locator('form').first().getByRole("button", { name: "Cor personalizada" })).toHaveAttribute("type", "button");
  await page.locator("form").first().getByRole("button", { name: "Cor personalizada" }).focus();
  await expect(page.locator("form").first().getByRole("button", { name: "Cor personalizada" })).toBeFocused();
  await page.getByLabel("Nome", { exact: true }).fill(categoryName);
  await page.locator("form").first().getByRole("radio", { name: "Cor #16a34a" }).click();
  await page.locator("#category-icon").fill("tag");
  await page.getByRole("button", { name: "Criar categoria" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Categoria criada" })).toBeVisible();
  await expect(page.getByRole("heading", { name: categoryName })).toBeVisible();

  const categoryRenameForm = page.getByLabel(`Novo nome de ${categoryName}`).locator("xpath=ancestor::form");
  await categoryRenameForm.getByLabel(`Novo nome de ${categoryName}`).fill(renamedCategory);
  await categoryRenameForm.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Categoria atualizada" })).toBeVisible();
  await page.getByRole("heading", { name: renamedCategory }).locator("xpath=ancestor::article").getByRole("button", { name: "Arquivar" }).click();
  await expect(page.getByRole("heading", { name: "Categorias arquivadas" }).locator("..")).toContainText(renamedCategory);
});
