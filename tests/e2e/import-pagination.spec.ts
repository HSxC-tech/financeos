import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { expect, test } from "@playwright/test";

const appUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";
const prisma = new PrismaClient();
const suffix = randomUUID();
const fileName = `spec-imp008-${suffix}.csv`;

test.afterAll(async () => {
  const batch = await prisma.importBatch.findFirst({ where: { fileName }, include: { importedTransactions: { select: { id: true } } } });
  if (batch) {
    const entityIds = [batch.id, ...batch.importedTransactions.map((row) => row.id)];
    await prisma.auditLog.deleteMany({ where: { entityId: { in: entityIds } } });
    await prisma.importBatch.delete({ where: { id: batch.id } });
  }
  await prisma.$disconnect();
});

test("paginates a long review batch without losing the search", async ({ page }) => {
  const rows = Array.from({ length: 101 }, (_, index) => `14/07/2026;PIX enviado;Lote longo ${suffix} ${index + 1};-1,00`).join("\n");
  await page.goto(`${appUrl}/imports`);
  await page.locator('input[name="file"]').setInputFiles({ name: fileName, mimeType: "text/csv", buffer: Buffer.from(`Data;Histórico;Descrição;Valor\n${rows}\n`) });
  await page.getByRole("button", { name: "Carregar extrato" }).click();

  const batch = page.getByTestId("import-batch").filter({ has: page.getByRole("heading", { name: fileName }) });
  await expect(batch.locator('input[form][data-bulk-row="true"]:visible')).toHaveCount(100);
  await expect(batch.getByText("Linhas 1–100 de 101", { exact: true })).toBeVisible();
  await batch.getByRole("link", { name: "Próxima página" }).click();
  await expect(batch.locator('input[form][data-bulk-row="true"]:visible')).toHaveCount(1);
  await expect(batch.getByText("Linhas 101–101 de 101", { exact: true })).toBeVisible();
  await expect(batch.getByRole("link", { name: "Próxima página" })).toHaveAttribute("aria-disabled", "true");
  await expect(page).toHaveURL(/page=2/);
});
