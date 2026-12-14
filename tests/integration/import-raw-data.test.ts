import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { Direction, PrismaClient, ReviewStatus, TransactionType } from "@prisma/client";
import { createLedgerMutationService } from "@/lib/application/transactions/ledger-mutation-service";

const prisma = new PrismaClient();
const userId = `imp001-${randomUUID()}`;
let accountId = "";

test.before(async () => { const user = await prisma.appUser.create({ data: { id: userId, accounts: { create: { name: "Importação", type: "CHECKING" } } }, include: { accounts: true } }); accountId = user.accounts[0].id; });
test.after(async () => { await prisma.appUser.delete({ where: { id: userId } }); await prisma.$disconnect(); });

test("persists raw banking fields without treating balance as transaction amount", async () => {
  const transaction = await createLedgerMutationService(prisma).createTransaction({
    userId, accountId, type: TransactionType.EXPENSE, direction: Direction.OUT, amount: -103.4, date: new Date("2026-07-14T12:00:00Z"), description: "Ebanx", source: "csv", reviewStatus: ReviewStatus.REVIEWED,
    history: "Pix Automático enviado", rawDescription: "  Ebanx  ", rawHistory: "Pix Automático enviado", displayDescription: "Ebanx", balanceAfter: 109.25, rawPayload: { "Descrição": "  Ebanx  ", "Saldo": "109,25" },
  });
  const stored = await prisma.transaction.findUniqueOrThrow({ where: { id: transaction.id } });
  assert.equal(stored.amount.toString(), "103.4");
  assert.equal(stored.history, "Pix Automático enviado");
  assert.equal(stored.rawDescription, "  Ebanx  ");
  assert.equal(stored.rawHistory, "Pix Automático enviado");
  assert.equal(stored.displayDescription, "Ebanx");
  assert.equal(stored.normalizedDescription, "EBANX");
  assert.equal(stored.balanceAfter?.toString(), "109.25");
  assert.deepEqual(stored.rawPayload, { "Descrição": "  Ebanx  ", "Saldo": "109,25" });
});
