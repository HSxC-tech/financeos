import assert from "node:assert/strict";
import test from "node:test";
import { TransactionType, Direction } from "@prisma/client";
import { calculateAnalyticsTotals, calculateAnalyticsSeries } from "../../lib/analytics/calculations";
import { AnalyticsService } from "../../lib/analytics/service";

interface MockTransaction {
  direction: Direction;
  type: TransactionType;
  amount: number;
  isTransfer?: boolean;
}

interface MockSeriesTransaction {
  date: Date;
  direction: Direction;
  type: TransactionType;
  amount: number;
  isTransfer?: boolean;
}

test("calculateAnalyticsTotals deve calcular totais corretamente para transações simples", () => {
  const transactions: MockTransaction[] = [
    { direction: Direction.IN, type: TransactionType.INCOME, amount: 1000, isTransfer: false },
    { direction: Direction.OUT, type: TransactionType.EXPENSE, amount: 300, isTransfer: false },
    { direction: Direction.OUT, type: TransactionType.INVESTMENT, amount: 200, isTransfer: false },
    { direction: Direction.OUT, type: TransactionType.GOAL_CONTRIBUTION, amount: 100, isTransfer: false },
  ];

  const result = calculateAnalyticsTotals(transactions, 0);

  assert.equal(result.income, 1000);
  assert.equal(result.expenses, 300);
  assert.equal(result.investments, 200);
  assert.equal(result.goals, 100);
  assert.equal(result.net, 400);
  assert.equal(result.savingsRate, 0.3);
});

test("calculateAnalyticsTotals deve excluir transferências dos totais", () => {
  const transactions: MockTransaction[] = [
    { direction: Direction.IN, type: TransactionType.INCOME, amount: 1000, isTransfer: false },
    { direction: Direction.IN, type: TransactionType.INCOME, amount: 500, isTransfer: true },
    { direction: Direction.OUT, type: TransactionType.EXPENSE, amount: 300, isTransfer: false },
  ];

  const result = calculateAnalyticsTotals(transactions, 0);

  assert.equal(result.income, 1000);
  assert.equal(result.expenses, 300);
});

test("calculateAnalyticsTotals deve calcular saldo de abertura e fechamento", () => {
  const transactions: MockTransaction[] = [
    { direction: Direction.IN, type: TransactionType.INCOME, amount: 1000, isTransfer: false },
    { direction: Direction.OUT, type: TransactionType.EXPENSE, amount: 300, isTransfer: false },
  ];

  const result = calculateAnalyticsTotals(transactions, 500);

  assert.equal(result.openingBalance, 500);
  assert.equal(result.closingBalance, 1200);
});

test("calculateAnalyticsSeries deve calcular séries diárias corretamente", () => {
  const transactions: MockSeriesTransaction[] = [
    { date: new Date("2024-01-01"), direction: Direction.IN, type: TransactionType.INCOME, amount: 1000, isTransfer: false },
    { date: new Date("2024-01-02"), direction: Direction.OUT, type: TransactionType.EXPENSE, amount: 300, isTransfer: false },
  ];

  const startDate = new Date("2024-01-01");
  const endDate = new Date("2024-01-02");

  const result = calculateAnalyticsSeries(transactions, "daily", startDate, endDate);

  assert.equal(result.labels.length, 2);
  assert.equal(result.income[0], 1000);
  assert.equal(result.expenses[1], 300);
});

test("AnalyticsService projeta somente os campos necessarios nas consultas", async () => {
  const calls: Array<Record<string, unknown>> = [];
  const prisma = {
    transaction: {
      findMany: async (args: Record<string, unknown>) => {
        calls.push(args);
        return [];
      },
    },
  } as never;

  const service = new AnalyticsService(prisma);
  await service.analyze({
    userId: "user",
    startDate: "2026-07-01",
    endDate: "2026-07-31",
    granularity: "daily",
  });

  assert.ok(calls.length > 0);
  assert.ok(calls.every((call) => "select" in call));
});

test("AnalyticsService.getCategoryBreakdown grupos por categoria real, sem categoria e desconsidera transferências com ordenação correta", async () => {
  const prisma = {
    transaction: {
      findMany: async () => [
        {
          amount: 50,
          direction: Direction.OUT,
          type: TransactionType.EXPENSE,
          isTransfer: false,
          categoryId: "cat1",
          category: { id: "cat1", name: "Alimentação" },
        },
        {
          amount: 80,
          direction: Direction.OUT,
          type: TransactionType.EXPENSE,
          isTransfer: false,
          categoryId: "cat2",
          category: { id: "cat2", name: "Moradia" },
        },
        {
          amount: 20,
          direction: Direction.OUT,
          type: TransactionType.EXPENSE,
          isTransfer: false,
          categoryId: null,
          category: null,
        },
        {
          amount: 500,
          direction: Direction.OUT,
          type: TransactionType.EXPENSE,
          isTransfer: true,
          categoryId: "cat1",
          category: { id: "cat1", name: "Alimentação" },
        },
      ],
    },
  } as never;

  const service = new AnalyticsService(prisma);
  const result = await service.getCategoryBreakdown({
    userId: "user1",
    startDate: "2026-07-01",
    endDate: "2026-07-31",
    granularity: "monthly",
  });

  assert.deepEqual(
    result.map(({ label, value }) => ({ label, value })),
    [
      { label: "Moradia", value: 80 },
      { label: "Alimentação", value: 50 },
      { label: "Sem categoria", value: 20 },
    ]
  );
});
