import assert from "node:assert/strict";
import test from "node:test";
import { calculateAccountAnalytics, calculateAnalyticsTotals } from "@/lib/analytics/calculations";
import { Direction, Prisma, TransactionType } from "@prisma/client";

test("dashboard executive totals exclude transfers from cash flow", () => {
  const totals = calculateAnalyticsTotals([{ direction: Direction.IN, type: TransactionType.INCOME, amount: 100, isTransfer: false }, { direction: Direction.OUT, type: TransactionType.EXPENSE, amount: 40, isTransfer: false }, { direction: Direction.OUT, type: TransactionType.TRANSFER, amount: 80, isTransfer: true }], 20);
  assert.equal(totals.income, 100);
  assert.equal(totals.expenses, 40);
  assert.equal(totals.net, 60);
  assert.equal(totals.closingBalance, 0);
});

test("dashboard balance series keeps initial balances and transfers while cash flow stays neutral", () => {
  const result = calculateAccountAnalytics({
    accounts: [{ id: "account", name: "Conta", initialBalance: new Prisma.Decimal(300) }],
    openingTransactions: [{ accountId: "account", date: new Date("2026-06-30T12:00:00Z"), direction: Direction.IN, type: TransactionType.INCOME, amount: new Prisma.Decimal(20), categoryId: null, categoryName: null }],
    periodTransactions: [{ accountId: "account", date: new Date("2026-07-02T12:00:00Z"), direction: Direction.OUT, type: TransactionType.TRANSFER, amount: new Prisma.Decimal(50), isTransfer: true, categoryId: null, categoryName: null }],
    startDate: new Date("2026-07-01T00:00:00Z"),
    endDate: new Date("2026-07-02T23:59:59Z"),
  });

  assert.equal(result.consolidated.openingBalance, 320);
  assert.equal(result.consolidated.closingBalance, 270);
  assert.equal(result.consolidated.income, 0);
  assert.equal(result.consolidated.expenses, 0);
  assert.deepEqual(result.consolidated.balanceSeries.map((point) => point.value), [320, 270]);
});
