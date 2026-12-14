import assert from "node:assert/strict";
import test from "node:test";
import { Direction, Prisma, TransactionType } from "@prisma/client";
import { calculateAccountAnalytics } from "@/lib/analytics/calculations";

test("account analytics shares one balance series for individual and consolidated views", () => {
  const result = calculateAccountAnalytics({
    accounts: [
      { id: "checking", name: "Conta corrente", initialBalance: new Prisma.Decimal(100) },
      { id: "wallet", name: "Carteira", initialBalance: new Prisma.Decimal(50) },
    ],
    openingTransactions: [
      { accountId: "checking", date: new Date("2026-06-30T12:00:00Z"), direction: Direction.IN, type: TransactionType.INCOME, amount: new Prisma.Decimal(20), isTransfer: false, categoryId: null, categoryName: null },
    ],
    periodTransactions: [
      { accountId: "checking", date: new Date("2026-07-02T12:00:00Z"), direction: Direction.OUT, type: TransactionType.EXPENSE, amount: new Prisma.Decimal(10), isTransfer: false, categoryId: "food", categoryName: "Alimentacao" },
      { accountId: "checking", date: new Date("2026-07-03T12:00:00Z"), direction: Direction.OUT, type: TransactionType.TRANSFER, amount: new Prisma.Decimal(30), isTransfer: true, categoryId: null, categoryName: null },
      { accountId: "wallet", date: new Date("2026-07-03T12:00:00Z"), direction: Direction.IN, type: TransactionType.TRANSFER, amount: new Prisma.Decimal(30), isTransfer: true, categoryId: null, categoryName: null },
    ],
    startDate: new Date("2026-07-01T00:00:00Z"),
    endDate: new Date("2026-07-03T23:59:59Z"),
  });

  const checking = result.accounts.find((account) => account.accountId === "checking");
  const wallet = result.accounts.find((account) => account.accountId === "wallet");
  assert.ok(checking);
  assert.ok(wallet);
  assert.equal(checking.openingBalance, 120);
  assert.equal(checking.closingBalance, 80);
  assert.equal(checking.expenses, 10);
  assert.equal(checking.income, 0);
  assert.equal(checking.transfersOut, 30);
  assert.equal(wallet.openingBalance, 50);
  assert.equal(wallet.closingBalance, 80);
  assert.equal(wallet.transfersIn, 30);
  assert.equal(result.consolidated.openingBalance, 170);
  assert.equal(result.consolidated.closingBalance, 160);
  assert.equal(result.consolidated.expenses, 10);
  assert.equal(result.consolidated.income, 0);
  assert.deepEqual(result.consolidated.balanceSeries.map((point) => point.value), [170, 160, 160]);
});
