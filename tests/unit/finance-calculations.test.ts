import assert from "node:assert/strict";
import test from "node:test";
import { Direction, TransactionStatus, TransactionType } from "@prisma/client";
import { calculateMonthlySummary } from "@/lib/finance/calculations";
import { fixtureTransactions } from "../fixtures/finance-fixtures";

test("monthly summary ignores transfers and pending rows in real expense calculation", () => {
  const summary = calculateMonthlySummary(fixtureTransactions);

  assert.equal(summary.income, 5000);
  assert.equal(summary.realExpenses, 1200.5);
  assert.equal(summary.investments, 900);
  assert.equal(summary.redemptions, 0);
  assert.equal(summary.goals, 400);
  assert.equal(summary.net, 2499.5);
  assert.equal(summary.savingsRate, 0.26);
});

test("monthly summary separates refunds, redemptions and transfers from operational income", () => {
  const summary = calculateMonthlySummary([
    tx(TransactionType.INCOME, Direction.IN, "1000.00"),
    tx(TransactionType.REFUND, Direction.IN, "100.00", { isRefund: true }),
    tx(TransactionType.REDEMPTION, Direction.IN, "250.00"),
    tx(TransactionType.TRANSFER, Direction.IN, "999.00", { isTransfer: true }),
    tx(TransactionType.EXPENSE, Direction.OUT, "300.00"),
    tx(TransactionType.INVESTMENT, Direction.OUT, "200.00", { isInvestment: true }),
    tx(TransactionType.GOAL_CONTRIBUTION, Direction.OUT, "150.00", { isGoalContribution: true }),
  ]);

  assert.equal(summary.income, 1000);
  assert.equal(summary.refunds, 100);
  assert.equal(summary.redemptions, 250);
  assert.equal(summary.realExpenses, 300);
  assert.equal(summary.investments, 200);
  assert.equal(summary.goals, 150);
  assert.equal(summary.net, 700);
});

test("monthly summary ignores every non-confirmed status", () => {
  for (const status of [TransactionStatus.PENDING, TransactionStatus.IGNORED, TransactionStatus.DELETED, TransactionStatus.NEEDS_REVIEW]) {
    const summary = calculateMonthlySummary([
      tx(TransactionType.INCOME, Direction.IN, "1000.00", { status }),
      tx(TransactionType.EXPENSE, Direction.OUT, "500.00", { status }),
      tx(TransactionType.REFUND, Direction.IN, "100.00", { status, isRefund: true }),
      tx(TransactionType.REDEMPTION, Direction.IN, "100.00", { status }),
    ]);

    assert.deepEqual(summary, {
      income: 0,
      realExpenses: 0,
      investments: 0,
      redemptions: 0,
      goals: 0,
      refunds: 0,
      net: 0,
      savingsRate: 0,
    });
  }
});

test("monthly summary has explicit behavior for every transaction type", () => {
  type SummaryBucket = "income" | "realExpenses" | "investments" | "redemptions" | "goals" | "refunds";
  const expected: Record<TransactionType, Partial<Record<SummaryBucket, number>>> = {
    [TransactionType.INCOME]: { income: 100 },
    [TransactionType.EXPENSE]: { realExpenses: 100 },
    [TransactionType.TRANSFER]: {},
    [TransactionType.INVESTMENT]: { investments: 100 },
    [TransactionType.REDEMPTION]: { redemptions: 100 },
    [TransactionType.GOAL_CONTRIBUTION]: { goals: 100 },
    [TransactionType.REFUND]: { refunds: 100 },
    [TransactionType.ADJUSTMENT]: {},
    [TransactionType.DEBT_PAYMENT]: {},
  };

  for (const type of Object.values(TransactionType)) {
    const inflowTypes: TransactionType[] = [TransactionType.INCOME, TransactionType.REDEMPTION, TransactionType.REFUND];
    const direction = inflowTypes.includes(type) ? Direction.IN : Direction.OUT;
    const summary = calculateMonthlySummary([tx(type, direction, "100.00")]);
    const partial = expected[type];

    assert.equal(summary.income, partial.income ?? 0, type);
    assert.equal(summary.realExpenses, partial.realExpenses ?? 0, type);
    assert.equal(summary.investments, partial.investments ?? 0, type);
    assert.equal(summary.redemptions, partial.redemptions ?? 0, type);
    assert.equal(summary.goals, partial.goals ?? 0, type);
    assert.equal(summary.refunds, partial.refunds ?? 0, type);
  }
});

function tx(
  type: TransactionType,
  direction: Direction,
  amount: string,
  overrides: Partial<{
    status: TransactionStatus;
    isTransfer: boolean;
    isInvestment: boolean;
    isGoalContribution: boolean;
    isRefund: boolean;
  }> = {}
) {
  return {
    type,
    direction,
    amount,
    status: overrides.status ?? TransactionStatus.CONFIRMED,
    isTransfer: overrides.isTransfer,
    isInvestment: overrides.isInvestment,
    isGoalContribution: overrides.isGoalContribution,
    isRefund: overrides.isRefund,
  };
}
