import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { expect, test } from "@playwright/test";

const appUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";
const prisma = new PrismaClient();
const fileName = `spec-imp008-mobile-${randomUUID()}.csv`;

test.afterAll(async () => {
  const batch = await prisma.importBatch.findFirst({ where: { fileName }, include: { importedTransactions: { select: { id: true } } } });
  if (batch) {
    await prisma.auditLog.deleteMany({ where: { entityId: { in: [batch.id, ...batch.importedTransactions.map((row) => row.id)] } } });
    await prisma.importBatch.delete({ where: { id: batch.id } });
  }
  await prisma.$disconnect();
});

test("uses readable cards and keeps review actions available on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${appUrl}/imports`);
  await page.locator('input[name="file"]').setInputFiles({ name: fileName, mimeType: "text/csv", buffer: Buffer.from("Data;Histórico;Descrição;Valor\n14/07/2026;PIX enviado;Mercado móvel;-10,00\n") });
  await page.getByRole("button", { name: "Carregar extrato" }).click();

  const batch = page.getByTestId("import-batch").filter({ has: page.getByRole("heading", { name: fileName }) });
  const card = batch.getByRole("article");
  await expect(card).toHaveCount(1);
  await expect(card.getByText("Mercado móvel", { exact: true })).toBeVisible();
  await expect(card.getByText("PIX enviado", { exact: true })).toBeVisible();
  await batch.getByRole("button", { name: "Revisar" }).click();
  await expect(page.getByRole("dialog", { name: "Revisar transação" })).toBeVisible();
});
