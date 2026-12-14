import { randomUUID } from "node:crypto";
import { Direction, PrismaClient, TransactionType } from "@prisma/client";
import { expect, test } from "@playwright/test";

const appUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";
const userId = "e2e-user";
const prisma = new PrismaClient();
const suffix = randomUUID();
const fileName = `spec-imp007-${suffix}.csv`;
let transactionId = "";

test.afterAll(async () => {
  const batch = await prisma.importBatch.findFirst({ where: { fileName }, include: { importedTransactions: { select: { id: true } } } });
  if (batch) {
    if (batch) await prisma.auditLog.deleteMany({ where: { entityType: "importRow", entityId: { in: batch.importedTransactions.map((row) => row.id) } } });
    await prisma.auditLog.deleteMany({ where: { entityType: "importBatch", entityId: batch.id } });
    await prisma.importBatch.delete({ where: { id: batch.id } }).catch(() => undefined);
  }
  if (transactionId) await prisma.transaction.delete({ where: { id: transactionId } }).catch(() => undefined);
  await prisma.$disconnect();
});

test("user sees the compared transaction and records an explicit false-positive decision", async ({ page }) => {
  const account = await prisma.account.findFirstOrThrow({ where: { userId, deletedAt: null }, orderBy: { name: "asc" } });
  const date = new Date("2026-07-14T12:00:00.000Z");
  const duplicate = await prisma.transaction.create({ data: {
    userId, accountId: account.id, type: TransactionType.EXPENSE, direction: Direction.OUT,
    amount: -33, date, competenceMonth: "2026-07", description: "Mercado Duplicado", normalizedDescription: "MERCADO DUPLICADO", source: "e2e-duplicate",
  } });
  transactionId = duplicate.id;

  await page.goto(`${appUrl}/imports`);
  await page.locator('input[name="file"]').setInputFiles({ name: fileName, mimeType: "text/csv", buffer: Buffer.from("Data;Histórico;Descrição;Valor\n14/07/2026;Pix enviado;Mercado Duplicado;-33,00\n") });
  await page.getByRole("button", { name: "Carregar extrato" }).click();

  const batch = page.getByTestId("import-batch").filter({ has: page.getByRole("heading", { name: fileName }) });
  await expect(batch.getByText("comparada com 14/07/2026: Mercado Duplicado", { exact: false })).toBeVisible();
  await expect(batch.getByRole("button", { name: "Manter nova" })).toBeVisible();
  await expect(batch.getByRole("button", { name: "Ignorar nova" })).toBeVisible();
  await expect(batch.getByRole("button", { name: "Não é duplicata" })).toBeVisible();
  await expect(batch.getByRole("button", { name: "Revisar manualmente" })).toBeVisible();

  await batch.getByRole("button", { name: "Não é duplicata" }).click();
  await expect(batch.getByRole("button", { name: "Não é duplicata" })).toHaveCount(0);
});
