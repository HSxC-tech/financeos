import { expect, test } from "@playwright/test";

const appUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";

test("uses Elements primitives while preserving transaction and transfer form semantics", async ({ page }) => {
  await page.goto(`${appUrl}/transactions`);

  const transactionForm = page.locator("form").filter({ has: page.locator("#transaction-description") });
  await expect(transactionForm.getByLabel("Descrição")).toHaveAttribute("required", "");
  await expect(transactionForm.getByLabel("Valor")).toHaveAttribute("type", "number");
  await expect(transactionForm.getByRole("button", { name: "Adicionar transação" })).toHaveAttribute("type", "submit");
  await expect(transactionForm.getByRole("button", { name: "Adicionar transação" })).toHaveClass(/focus-visible:outline-2/);
  await transactionForm.getByText("Controles avançados", { exact: true }).click();
  await expect(transactionForm.getByLabel("Tipo")).toBeVisible();
  await expect(transactionForm.getByLabel("Movimentação")).toBeVisible();

  const transferForm = page.getByRole("heading", { name: "Transferir entre contas" }).locator("xpath=ancestor::form");
  await expect(transferForm.getByLabel("Conta de origem")).toHaveAttribute("required", "");
  await expect(transferForm.getByLabel("Conta de destino")).toHaveAttribute("required", "");
  await expect(transferForm.getByRole("button", { name: "Transferir" })).toHaveAttribute("type", "submit");
  await expect(transferForm.getByRole("button", { name: "Transferir" })).toHaveClass(/focus-visible:outline-2/);
});
