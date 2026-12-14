import { randomUUID } from "node:crypto";
import { Direction, ImportStatus, PrismaClient, TransactionType } from "@prisma/client";
import { expect, test } from "@playwright/test";
import { normalizeDescription } from "@/lib/finance/normalizer";

const appUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";
const prisma = new PrismaClient();
const userId = "e2e-user";
const suffix = randomUUID();
const originalDescription = `Importada ${suffix}`;
const editedDescription = `Importada revisada ${suffix}`;
let transactionId = "";
let batchId = "";

test.beforeEach(async () => {
  const now = new Date();
  const competenceMonth = now.toISOString().slice(0, 7);
  const account = await prisma.account.findFirstOrThrow({ where: { userId, deletedAt: null, isActive: true } });
  const batch = await prisma.importBatch.create({ data: { userId, accountId: account.id, fileName: "e2e-lifecycle.csv", source: "csv", status: ImportStatus.CONFIRMED } });
  batchId = batch.id;
  const transaction = await prisma.transaction.create({ data: {
    userId, accountId: account.id, importBatchId: batch.id, type: TransactionType.EXPENSE, direction: Direction.OUT,
    amount: 15, date: now, competenceMonth, description: originalDescription,
    displayDescription: originalDescription, rawDescription: "LINHA ORIGINAL CSV", normalizedDescription: normalizeDescription(originalDescription), source: "csv",
  } });
  transactionId = transaction.id;
});

test.afterEach(async () => {
  if (batchId) await prisma.importBatch.delete({ where: { id: batchId } }).catch(() => undefined);
});

test.afterAll(async () => { await prisma.$disconnect(); });

test("edits and soft-deletes only the selected imported transaction", async ({ page }) => {
  await page.goto(`${appUrl}/transactions?q=${encodeURIComponent(originalDescription)}`);
  const row = page.getByRole("row").filter({ hasText: originalDescription });
  await row.getByText("Editar", { exact: true }).click();
  await page.locator('tbody input[name="description"]').fill(editedDescription);
  await page.locator('tbody button:has-text("Salvar")').click();
  await expect.poll(async () => (await prisma.transaction.findUniqueOrThrow({ where: { id: transactionId } })).description).toBe(editedDescription);
  await page.goto(`${appUrl}/transactions?q=${encodeURIComponent(editedDescription)}`);
  await expect(page.getByRole("row").filter({ hasText: editedDescription })).toBeVisible();

  const edited = await prisma.transaction.findUniqueOrThrow({ where: { id: transactionId } });
  expect(edited.importBatchId).toBe(batchId);
  expect(edited.rawDescription).toBe("LINHA ORIGINAL CSV");

  const editedRow = page.getByRole("row").filter({ hasText: editedDescription });
  await editedRow.getByText("Editar", { exact: true }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.locator('button[title="Excluir transação"]').click();
  await expect(page.getByRole("row").filter({ hasText: editedDescription })).toHaveCount(0);
  await expect.poll(async () => (await prisma.transaction.findUniqueOrThrow({ where: { id: transactionId } })).deletedAt).not.toBeNull();
});
