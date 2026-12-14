import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { Direction, ImportStatus, PrismaClient, TransactionStatus, TransactionType } from "@prisma/client";
import { createLedgerMutationService, LedgerMutationServiceError } from "@/lib/application/transactions/ledger-mutation-service";

const prisma = new PrismaClient();
const runId = `imported-lifecycle-${randomUUID()}`;
const ownerId = `${runId}-owner`;
const foreignId = `${runId}-foreign`;
let accountId = "";
let importedTransactionId = "";
let siblingTransactionId = "";
let batchId = "";

test.before(async () => {
  await prisma.appUser.createMany({ data: [{ id: ownerId }, { id: foreignId }] });
  const account = await prisma.account.create({ data: { userId: ownerId, name: "Conta importada", type: "CHECKING", initialBalance: 100, currentBalance: 70 } });
  accountId = account.id;
  const batch = await prisma.importBatch.create({ data: { userId: ownerId, accountId, fileName: "lifecycle.csv", source: "csv", status: ImportStatus.CONFIRMED } });
  batchId = batch.id;
  const transactions = await prisma.transaction.createManyAndReturn({
    data: [
      { userId: ownerId, accountId, importBatchId: batchId, type: TransactionType.EXPENSE, direction: Direction.OUT, amount: 20, date: new Date("2026-08-10T12:00:00.000Z"), competenceMonth: "2026-08", description: "Mercado original", displayDescription: "Mercado importado", history: "Pagamento via PIX", rawDescription: "MERCADO ORIGINAL NO CSV", rawHistory: "PIX DÉBITO", rawPayload: { sourceRow: 2, bank: "Banco de teste" }, balanceAfter: 80, normalizedDescription: "MERCADO ORIGINAL", source: "csv" },
      { userId: ownerId, accountId, importBatchId: batchId, type: TransactionType.EXPENSE, direction: Direction.OUT, amount: 10, date: new Date("2026-08-11T12:00:00.000Z"), competenceMonth: "2026-08", description: "Farmácia irmã", rawDescription: "FARMACIA CSV", normalizedDescription: "FARMACIA IRMA", source: "csv" },
    ],
  });
  importedTransactionId = transactions[0].id;
  siblingTransactionId = transactions[1].id;
});

test.after(async () => {
  await prisma.appUser.deleteMany({ where: { id: { in: [ownerId, foreignId] } } });
  await prisma.$disconnect();
});

test("editing and deleting one confirmed imported transaction preserves its source and sibling", async () => {
  const service = createLedgerMutationService(prisma);
  await service.updateTransaction({ userId: ownerId, transactionId: importedTransactionId, description: "Mercado revisado", amount: 25 });

  const edited = await prisma.transaction.findUniqueOrThrow({ where: { id: importedTransactionId } });
  const sibling = await prisma.transaction.findUniqueOrThrow({ where: { id: siblingTransactionId } });
  assert.equal(edited.description, "Mercado revisado");
  assert.equal(edited.displayDescription, "Mercado revisado");
  assert.equal(edited.history, "Pagamento via PIX");
  assert.equal(edited.rawDescription, "MERCADO ORIGINAL NO CSV");
  assert.equal(edited.rawHistory, "PIX DÉBITO");
  assert.deepEqual(edited.rawPayload, { sourceRow: 2, bank: "Banco de teste" });
  assert.equal(edited.balanceAfter?.toString(), "80");
  assert.equal(edited.importBatchId, batchId);
  assert.equal(sibling.description, "Farmácia irmã");
  assert.equal(await prisma.importBatch.count({ where: { id: batchId, status: ImportStatus.CONFIRMED } }), 1);

  await service.softDeleteTransaction({ userId: ownerId, transactionId: importedTransactionId });
  const deleted = await prisma.transaction.findUniqueOrThrow({ where: { id: importedTransactionId } });
  assert.equal(deleted.status, TransactionStatus.DELETED);
  assert.ok(deleted.deletedAt);
  assert.equal((await prisma.transaction.findUniqueOrThrow({ where: { id: siblingTransactionId } })).deletedAt, null);
  assert.equal((await prisma.account.findUniqueOrThrow({ where: { id: accountId } })).currentBalance.toString(), "90");
  assert.equal(await prisma.auditLog.count({ where: { userId: ownerId, entityId: importedTransactionId, action: { in: ["update", "soft_delete"] } } }), 2);
});

test("an owner cannot mutate an imported transaction that belongs to another user", async () => {
  const foreignAccount = await prisma.account.create({ data: { userId: foreignId, name: "Conta estrangeira", type: "CASH", initialBalance: 0, currentBalance: 0 } });
  const foreignTransaction = await prisma.transaction.create({ data: { userId: foreignId, accountId: foreignAccount.id, type: TransactionType.EXPENSE, direction: Direction.OUT, amount: 5, date: new Date("2026-08-12T12:00:00.000Z"), competenceMonth: "2026-08", description: "Estrangeira", normalizedDescription: "ESTRANGEIRA", source: "csv" } });

  await assert.rejects(
    () => createLedgerMutationService(prisma).softDeleteTransaction({ userId: ownerId, transactionId: foreignTransaction.id }),
    LedgerMutationServiceError,
  );
  assert.equal((await prisma.transaction.findUniqueOrThrow({ where: { id: foreignTransaction.id } })).deletedAt, null);
});
