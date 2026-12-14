import { expect, test } from "@playwright/test";

const appUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

test("user maps, reviews, and confirms an included CSV row", async ({ page }) => {
  const fileName = `spec029-${suffix}.csv`;
  const initialDescription = `SPEC 029 ${suffix}`;
  const reviewedDescription = `${initialDescription} revisada`;

  await page.goto(`${appUrl}/imports`);
  await expect(page.getByRole("heading", { name: "Importar extrato", exact: true })).toBeVisible();
  await page.locator('input[name="file"]').setInputFiles({ name: fileName, mimeType: "text/csv", buffer: Buffer.from(`Data;Historico;Valor\n12/07/2026;${initialDescription};-12,34\n`) });
  await page.getByRole("button", { name: "Carregar extrato" }).click();

  const batch = page.getByRole("heading", { name: fileName }).locator("xpath=ancestor::section");
  await expect(batch).toContainText(initialDescription);
  await expect(batch.getByRole("button", { name: "Salvar revis" })).toHaveCount(0);
  await batch.getByRole("button", { name: "Revisar" }).click();
  const review = page.getByRole("dialog", { name: "Revisar transação" });
  await review.getByLabel("Descrição").fill(reviewedDescription);
  await review.getByRole("button", { name: "Salvar revisão" }).click();
  await expect(review).toBeHidden();
  await page.reload();
  const reviewedBatch = page.getByTestId("import-batch").filter({ has: page.getByRole("heading", { name: fileName }) });
  await expect(reviewedBatch).toContainText(new RegExp(reviewedDescription, "i"));

  page.once("dialog", (dialog) => dialog.accept());
  await reviewedBatch.getByRole("button", { name: "Confirmar 1" }).click();
  await expect(reviewedBatch).toContainText("Confirmada");
});
