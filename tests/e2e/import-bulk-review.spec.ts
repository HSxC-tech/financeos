import { expect, test } from "@playwright/test";

const appUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

test("user can clear, ignore and restore the exact selected import rows", async ({ page }) => {
  const fileName = `spec-imp005-${suffix}.csv`;

  await page.goto(`${appUrl}/imports`);
  await page.locator('input[name="file"]').setInputFiles({
    name: fileName,
    mimeType: "text/csv",
    buffer: Buffer.from("Data;Histórico;Descrição;Valor\n14/07/2026;Pix enviado;Mercado A;-10,00\n14/07/2026;Pix enviado;Mercado B;-20,00\n"),
  });
  await page.getByRole("button", { name: "Carregar extrato" }).click();

  const batch = page.getByTestId("import-batch").filter({ has: page.getByRole("heading", { name: fileName }) });
  const rows = batch.locator('input[form][data-bulk-row="true"]:visible');
  await expect(rows).toHaveCount(2);
  await rows.nth(0).check();
  await rows.nth(1).check();
  await expect(batch.getByText("2 transações selecionadas", { exact: true })).toBeVisible();
  await expect(batch.getByRole("button", { name: "Ignorar 2 transações selecionadas" })).toBeVisible();

  await batch.getByRole("button", { name: "Limpar seleção" }).click();
  await expect(batch.getByText("0 transações selecionadas", { exact: true })).toBeVisible();

  await rows.nth(0).check();
  await rows.nth(1).check();
  page.once("dialog", (dialog) => dialog.accept());
  await batch.getByRole("button", { name: "Ignorar 2 transações selecionadas" }).click();
  await expect(batch.getByText("Ignorada pelo usuário", { exact: true }).filter({ visible: true })).toHaveCount(2);

  await batch.getByRole("button", { name: "Incluir 2 transações selecionadas" }).click();
  await expect(batch.getByText("Ignorada pelo usuário", { exact: true })).toHaveCount(0);

  await page.goto(`${appUrl}/imports?filter=invalid&q=Mercado%20A`);
  await expect(page.locator('select[name="filter"]')).toHaveValue("invalid");
  await expect(page.locator('select[name="filter"] option[value="invalid"]')).toHaveText("Inválidas (0)");
  await expect(page.getByText("Nenhuma linha corresponde aos filtros atuais.", { exact: false })).toBeVisible();
});
