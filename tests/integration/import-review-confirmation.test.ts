import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { Direction, ImportStatus, PrismaClient, TransactionType } from "@prisma/client";
import { createLedgerMutationService } from "@/lib/application/transactions/ledger-mutation-service";
import { createImportReviewService, ImportReviewError } from "@/lib/application/imports/import-review-service";

const prisma = new PrismaClient();
const runId = `spec029-${randomUUID()}`;
const ownerId = `${runId}-owner`;
const foreignId = `${runId}-foreign`;
let accountId = "";
let categoryId = "";
let batchId = "";
let rowId = "";
let secondRowId = "";
let foreignBatchId = "";
let foreignRowId = "";

test.before(async () => {
  process.env.DEV_USER_ID = ownerId;
  const [owner, foreign] = await Promise.all([
    prisma.appUser.create({ data: { id: ownerId } }),
    prisma.appUser.create({ data: { id: foreignId } }),
  ]);
  const account = await prisma.account.create({ data: { userId: owner.id, name: "SPEC-029", type: "CHECKING", initialBalance: 0, currentBalance: 0 } });
  accountId = account.id;
  const category = await prisma.category.create({ data: { userId: owner.id, name: "Importacao", kind: "EXPENSE" } });
  categoryId = category.id;
  await prisma.transaction.create({ data: {
    userId: owner.id, accountId, categoryId, type: TransactionType.EXPENSE, direction: Direction.OUT,
    amount: -42.5, date: new Date("2026-07-10T12:00:00.000Z"), competenceMonth: "2026-07",
    description: "Mercado Central", normalizedDescription: "MERCADO CENTRAL", source: "integration-test",
  } });
  const batch = await prisma.importBatch.create({ data: {
    userId: owner.id, accountId, fileName: "spec029.csv", source: "test", status: ImportStatus.REVIEWING,
    totalRows: 1, delimiter: ";", mappingJson: { date: "Data", description: "Historico", amount: "Valor" },
    importedTransactions: { create: [
      { rawData: { rowNumber: 2 }, parsedDate: new Date("2026-07-10T12:00:00.000Z"), parsedAmount: -42.5, parsedDescription: "Mercado Central", isValid: true, included: true },
      { rawData: { rowNumber: 3 }, parsedDate: new Date("2026-07-09T12:00:00.000Z"), parsedAmount: -10, parsedDescription: "Padaria", isValid: true, included: true },
    ] },
  }, include: { importedTransactions: true } });
  batchId = batch.id;
  rowId = batch.importedTransactions[0].id;
  secondRowId = batch.importedTransactions[1].id;
  const foreignAccount = await prisma.account.create({ data: { userId: foreign.id, name: "Foreign", type: "CASH", initialBalance: 0, currentBalance: 0 } });
  const foreignBatch = await prisma.importBatch.create({ data: { userId: foreign.id, accountId: foreignAccount.id, fileName: "foreign.csv", source: "test", importedTransactions: { create: { rawData: {} } } }, include: { importedTransactions: true } });
  foreignBatchId = foreignBatch.id;
  foreignRowId = foreignBatch.importedTransactions[0].id;
});

test.after(async () => {
  await prisma.appUser.deleteMany({ where: { id: { in: [ownerId, foreignId] } } });
  await prisma.$disconnect();
});

test("row review is owner-scoped, records duplicate override audit, and preserves mapping metadata", async () => {
  const { PATCH } = await import("@/app/api/imports/[batchId]/rows/[rowId]/route");
  const response = await PATCH(new Request("http://localhost/api/imports/row", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ suggestedCategoryId: categoryId, suggestedType: "EXPENSE", included: true, ignored: false, duplicateOverride: true }) }), { params: Promise.resolve({ batchId, rowId }) });
  assert.equal(response.status, 200);
  const row = await prisma.importedTransaction.findUniqueOrThrow({ where: { id: rowId }, include: { importBatch: true } });
  assert.equal(row.duplicateReason, "same_account_date_amount_description");
  assert.equal(row.duplicateOverride, true);
  assert.equal(row.displayDescription, "Mercado Central");
  assert.equal(row.importBatch.delimiter, ";");
  assert.deepEqual(row.importBatch.mappingJson, { date: "Data", description: "Historico", amount: "Valor" });
  assert.equal(await prisma.auditLog.count({ where: { userId: ownerId, entityType: "importRow", entityId: rowId, action: "duplicate_override" } }), 1);

  const forbidden = await PATCH(new Request("http://localhost/api/imports/row", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ included: false }) }), { params: Promise.resolve({ batchId: foreignBatchId, rowId: foreignRowId }) });
  assert.equal(forbidden.status, 404);
});

test("included valid rows remain replay-safe through the stable ledger idempotency key", async () => {
  const service = createLedgerMutationService(prisma);
  const key = `csv:${batchId}:${rowId}`;
  const input = { userId: ownerId, accountId, categoryId, type: TransactionType.EXPENSE, direction: Direction.OUT, amount: -42.5, date: new Date("2026-07-11T12:00:00.000Z"), description: "SPEC-029 replay", source: "csv", importBatchId: batchId, externalId: key, idempotencyKey: key };
  const [first, second] = await Promise.all([service.createTransaction(input), service.createTransaction(input)]);
  assert.equal(first.id, second.id);
  assert.equal(await prisma.transaction.count({ where: { userId: ownerId, externalId: key } }), 1);
});

test("bulk review changes only selected owned rows and records the effective scope", async () => {
  const service = createImportReviewService(prisma);
  const result = await service.bulkReview({ userId: ownerId, batchId, rowIds: [rowId, secondRowId], action: "ignore" });

  assert.deepEqual(new Set(result.rowIds), new Set([rowId, secondRowId]));
  const rows = await prisma.importedTransaction.findMany({ where: { id: { in: [rowId, secondRowId] } }, orderBy: { id: "asc" } });
  assert.equal(rows.every((row) => row.ignored && !row.included), true);
  assert.equal(await prisma.auditLog.count({ where: { userId: ownerId, entityType: "importBatch", entityId: batchId, action: "bulk_ignore", afterJson: { path: ["rowIds"], array_contains: rowId } } }), 1);
});

test("bulk review rejects foreign batches without altering their rows", async () => {
  const service = createImportReviewService(prisma);
  await assert.rejects(
    () => service.bulkReview({ userId: ownerId, batchId: foreignBatchId, rowIds: [foreignRowId], action: "ignore" }),
    ImportReviewError,
  );
  const foreignRow = await prisma.importedTransaction.findUniqueOrThrow({ where: { id: foreignRowId } });
  assert.equal(foreignRow.ignored, false);
  assert.equal(foreignRow.included, true);
});

test("bulk review applies category and type only to selected rows and rejects invalid categories", async () => {
  const service = createImportReviewService(prisma);
  await service.bulkReview({ userId: ownerId, batchId, rowIds: [rowId], action: "category", categoryId });
  await service.bulkReview({ userId: ownerId, batchId, rowIds: [rowId], action: "type", suggestedType: TransactionType.INCOME });
  await service.bulkReview({ userId: ownerId, batchId, rowIds: [rowId, secondRowId], action: "include" });

  const rows = await prisma.importedTransaction.findMany({ where: { id: { in: [rowId, secondRowId] } }, orderBy: { id: "asc" } });
  const editedRow = rows.find((row) => row.id === rowId)!;
  const untouchedRow = rows.find((row) => row.id === secondRowId)!;
  assert.equal(editedRow.suggestedCategoryId, categoryId);
  assert.equal(editedRow.suggestedType, TransactionType.INCOME);
  assert.equal(untouchedRow.suggestedCategoryId, null);
  assert.equal(untouchedRow.suggestedType, null);
  assert.equal(rows.every((row) => row.included && !row.ignored), true);

  await assert.rejects(
    () => service.bulkReview({ userId: ownerId, batchId, rowIds: [rowId], action: "category", categoryId: "not-a-category" }),
    ImportReviewError,
  );
  assert.equal((await prisma.importedTransaction.findUniqueOrThrow({ where: { id: rowId } })).suggestedCategoryId, categoryId);
});

test("duplicate decisions are explicit, auditable and owner-scoped", async () => {
  const service = createImportReviewService(prisma);
  await service.resolveDuplicate({ userId: ownerId, batchId, rowId, decision: "not_duplicate" });
  const row = await prisma.importedTransaction.findUniqueOrThrow({ where: { id: rowId } });
  assert.equal(row.duplicateOverride, true);
  assert.equal(row.included, true);
  assert.equal(row.ignored, false);
  assert.equal(row.needsReview, false);
  assert.equal(await prisma.auditLog.count({ where: { userId: ownerId, entityType: "importRow", entityId: rowId, action: "duplicate_not_duplicate" } }), 1);

  await assert.rejects(
    () => service.resolveDuplicate({ userId: ownerId, batchId: foreignBatchId, rowId: foreignRowId, decision: "ignore_new" }),
    ImportReviewError,
  );
  const foreignRow = await prisma.importedTransaction.findUniqueOrThrow({ where: { id: foreignRowId } });
  assert.equal(foreignRow.ignored, false);
});
