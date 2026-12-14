import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { Direction, PrismaClient, TransactionType } from "@prisma/client";
import { AnalyticsScopeError, AnalyticsService } from "@/lib/analytics/service";

const prisma = new PrismaClient();
const runId = `graf006-${randomUUID()}`;
const ownerId = `${runId}-owner`;
const foreignId = `${runId}-foreign`;
const checkingId = `${runId}-checking`;
const walletId = `${runId}-wallet`;
const foreignAccountId = `${runId}-foreign-account`;

test.before(async () => {
  await prisma.appUser.createMany({ data: [{ id: ownerId }, { id: foreignId }] });
  await prisma.account.createMany({
    data: [
      { id: checkingId, userId: ownerId, name: "Conta corrente", type: "CHECKING", initialBalance: 100, currentBalance: 80 },
      { id: walletId, userId: ownerId, name: "Carteira", type: "CASH", initialBalance: 50, currentBalance: 80 },
      { id: foreignAccountId, userId: foreignId, name: "Conta alheia", type: "CHECKING", initialBalance: 999, currentBalance: 999 },
    ],
  });
  await prisma.transaction.createMany({
    data: [
      { id: `${runId}-opening`, userId: ownerId, accountId: checkingId, type: TransactionType.INCOME, direction: Direction.IN, amount: 20, date: new Date("2026-06-30T12:00:00Z"), competenceMonth: "2026-06", description: "Abertura", source: "test" },
      { id: `${runId}-expense`, userId: ownerId, accountId: checkingId, type: TransactionType.EXPENSE, direction: Direction.OUT, amount: 10, date: new Date("2026-07-02T12:00:00Z"), competenceMonth: "2026-07", description: "Despesa", source: "test" },
      { id: `${runId}-transfer-out`, userId: ownerId, accountId: checkingId, type: TransactionType.TRANSFER, direction: Direction.OUT, amount: 30, date: new Date("2026-07-03T12:00:00Z"), competenceMonth: "2026-07", description: "Transferencia enviada", source: "test", isTransfer: true, transferGroupId: `${runId}-transfer` },
      { id: `${runId}-transfer-in`, userId: ownerId, accountId: walletId, type: TransactionType.TRANSFER, direction: Direction.IN, amount: 30, date: new Date("2026-07-03T12:00:00Z"), competenceMonth: "2026-07", description: "Transferencia recebida", source: "test", isTransfer: true, transferGroupId: `${runId}-transfer` },
    ],
  });
});

test.after(async () => {
  await prisma.appUser.deleteMany({ where: { id: { in: [ownerId, foreignId] } } });
  await prisma.$disconnect();
});

test("PostgreSQL account analytics returns reusable individual and consolidated series", async () => {
  const result = await new AnalyticsService(prisma).getAccountsAnalytics({
    userId: ownerId,
    accountIds: [checkingId, walletId],
    startDate: "2026-07-01",
    endDate: "2026-07-03",
    granularity: "daily",
  });

  assert.equal(result.accounts.length, 2);
  assert.equal(result.accounts.find((account) => account.accountId === checkingId)?.openingBalance, 120);
  assert.equal(result.accounts.find((account) => account.accountId === checkingId)?.closingBalance, 80);
  assert.equal(result.accounts.find((account) => account.accountId === checkingId)?.transfersOut, 30);
  assert.equal(result.accounts.find((account) => account.accountId === checkingId)?.transfersIn, 0);
  assert.equal(result.accounts.find((account) => account.accountId === walletId)?.openingBalance, 50);
  assert.equal(result.accounts.find((account) => account.accountId === walletId)?.closingBalance, 80);
  assert.equal(result.accounts.find((account) => account.accountId === walletId)?.transfersIn, 30);
  assert.equal(result.accounts.find((account) => account.accountId === walletId)?.transfersOut, 0);
  assert.equal(result.consolidated.openingBalance, 170);
  assert.equal(result.consolidated.closingBalance, 160);
  assert.equal(result.consolidated.income, 0);
  assert.equal(result.consolidated.expenses, 10);
  assert.equal(result.consolidated.transfersIn, 30);
  assert.equal(result.consolidated.transfersOut, 30);
  assert.deepEqual(result.consolidated.balanceSeries.map((point) => point.value), [170, 160, 160]);
});

test("PostgreSQL account analytics rejects a foreign account without leaking ownership", async () => {
  await assert.rejects(
    new AnalyticsService(prisma).getAccountsAnalytics({
      userId: ownerId,
      accountIds: [foreignAccountId],
      startDate: "2026-07-01",
      endDate: "2026-07-03",
      granularity: "daily",
    }),
    (error: unknown) => error instanceof AnalyticsScopeError && error.message === "Recurso nao encontrado.",
  );
});
