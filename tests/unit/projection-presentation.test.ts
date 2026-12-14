import assert from "node:assert/strict";
import test from "node:test";
import { buildMonthlyForecast, type ForecastPlannedItem, type ForecastRealizedTransaction } from "@/lib/application/planning/monthly-forecast-service";
import { presentProjection, type PresentedProjection } from "@/lib/application/planning/projection-presentation";

const asOfDate = "2026-09-15";

const fixtureItems: ForecastPlannedItem[] = [
  { id: "income", month: "2026-09", label: "Renda", direction: "IN", amountCents: 300000, source: "PLANNED_INCOME", estimated: false, confidence: 1, bucket: "income" },
  { id: "expense", month: "2026-09", label: "Gasto", direction: "OUT", amountCents: 200000, source: "COMMITMENT", estimated: false, confidence: 1, bucket: "expense" },
  { id: "investment", month: "2026-09", label: "Investimento", direction: "OUT", amountCents: 150000, source: "HISTORICAL_ESTIMATE", estimated: false, confidence: 1, bucket: "cash" },
];

function buildMonth(overrides: {
  plannedItems?: ForecastPlannedItem[];
  realizedTransactions?: ForecastRealizedTransaction[];
  openingBalanceCents?: number;
}) {
  return buildMonthlyForecast({
    asOfDate,
    cutoffDate: asOfDate,
    openingBalanceCents: overrides.openingBalanceCents ?? 0,
    plannedItems: overrides.plannedItems ?? [],
    realizedTransactions: overrides.realizedTransactions ?? [],
  });
}

const fixture = (opening: number) => buildMonth({ plannedItems: fixtureItems, openingBalanceCents: opening })[0];

test("projeção-clareza: fixture 300000 renda, 200000 gasto, 150000 saída não operacional, abertura 200000", () => {
  const month = fixture(200000);
  const presented: PresentedProjection = presentProjection(month, true);

  assert.equal(presented.month, "2026-09");
  assert.equal(presented.resultCents, 100000);
  assert.equal(presented.cashVariationCents, -50000);
  assert.equal(presented.closingBalanceCents, 150000);
  assert.equal(presented.operatingDeficit, false);
  assert.equal(presented.negativeClosingBalance, false);
});

test("projeção-clareza: abertura 0 produz saldo negativo e alerta, mantendo resultado positivo", () => {
  const month = fixture(0);
  const presented = presentProjection(month, true);

  assert.equal(presented.resultCents, 100000);
  assert.equal(presented.cashVariationCents, -50000);
  assert.equal(presented.closingBalanceCents, -50000);
  assert.equal(presented.operatingDeficit, false);
  assert.equal(presented.negativeClosingBalance, true);
});

test("projeção-clareza: resultado negativo com saldo positivo emite déficit operacional, não insolvência", () => {
  const items: ForecastPlannedItem[] = [
    { id: "salary", month: "2026-09", label: "Renda", direction: "IN", amountCents: 100000, source: "PLANNED_INCOME", estimated: false, confidence: 1, bucket: "income" },
    { id: "bills", month: "2026-09", label: "Contas", direction: "OUT", amountCents: 300000, source: "COMMITMENT", estimated: false, confidence: 1, bucket: "expense" },
  ];
  const month = buildMonth({ plannedItems: items, openingBalanceCents: 500000 })[0];
  const presented = presentProjection(month, true);

  assert.equal(presented.resultCents, -200000);
  assert.equal(presented.closingBalanceCents, 300000);
  assert.equal(presented.operatingDeficit, true);
  assert.equal(presented.negativeClosingBalance, false);
});

test("projeção-clareza: transferência interna permanece neutra para resultado, caixa e saldo", () => {
  const transferTx: ForecastRealizedTransaction = {
    id: "transfer",
    date: "2026-09-10",
    amount: "500.00",
    direction: "OUT",
    type: "TRANSFER",
    isTransfer: true,
  };
  const income: ForecastPlannedItem = {
    id: "income",
    month: "2026-09",
    label: "Renda",
    direction: "IN",
    amountCents: 200000,
    source: "PLANNED_INCOME",
    estimated: false,
    confidence: 1,
    bucket: "income",
  };

  const withoutTransfer = buildMonth({ plannedItems: [income], openingBalanceCents: 100000 })[0];
  const withTransfer = buildMonth({ plannedItems: [income], realizedTransactions: [transferTx], openingBalanceCents: 100000 })[0];

  const p1 = presentProjection(withoutTransfer, true);
  const p2 = presentProjection(withTransfer, true);

  assert.deepEqual(
    { resultCents: p1.resultCents, cashVariationCents: p1.cashVariationCents, closingBalanceCents: p1.closingBalanceCents },
    { resultCents: p2.resultCents, cashVariationCents: p2.cashVariationCents, closingBalanceCents: p2.closingBalanceCents },
  );
});

test("projeção-clareza: zero calculado com fontes aparece conhecido (não nulo)", () => {
  const items: ForecastPlannedItem[] = [
    { id: "income", month: "2026-09", label: "Renda", direction: "IN", amountCents: 100000, source: "PLANNED_INCOME", estimated: false, confidence: 1, bucket: "income" },
    { id: "expense", month: "2026-09", label: "Gasto", direction: "OUT", amountCents: 100000, source: "COMMITMENT", estimated: false, confidence: 1, bucket: "expense" },
  ];
  const month = buildMonth({ plannedItems: items, openingBalanceCents: 0 })[0];
  const presented = presentProjection(month, true);

  assert.equal(month.sources.length > 0, true);
  assert.equal(presented.resultCents, 0);
  assert.equal(presented.cashVariationCents, 0);
  assert.equal(presented.closingBalanceCents, 0);
  assert.equal(presented.operatingDeficit, false);
  assert.equal(presented.negativeClosingBalance, false);
});

test("projeção-clareza: sem fontes mantém resultado/variação indisponíveis, saldo depende de contas", () => {
  const month = buildMonth({ openingBalanceCents: 50000 })[0];

  const withAccounts = presentProjection(month, true);
  assert.equal(withAccounts.resultCents, null);
  assert.equal(withAccounts.cashVariationCents, null);
  assert.equal(withAccounts.closingBalanceCents, 50000);

  const withoutAccounts = presentProjection(month, false);
  assert.equal(withoutAccounts.resultCents, null);
  assert.equal(withoutAccounts.cashVariationCents, null);
  assert.equal(withoutAccounts.closingBalanceCents, null);
});

test("projeção-clareza: sem contas, saldo é indisponível mesmo com fontes", () => {
  const month = fixture(200000);
  const presented = presentProjection(month, false);

  assert.equal(presented.resultCents, 100000);
  assert.equal(presented.cashVariationCents, -50000);
  assert.equal(presented.closingBalanceCents, null);
  assert.equal(presented.negativeClosingBalance, false);
});

test("projeção-clareza: centavos são preservados como inteiros, sem conversão para ponto flutuante", () => {
  const items: ForecastPlannedItem[] = [
    { id: "income", month: "2026-09", label: "Renda", direction: "IN", amountCents: 1, source: "PLANNED_INCOME", estimated: false, confidence: 1, bucket: "income" },
    { id: "expense", month: "2026-09", label: "Gasto", direction: "OUT", amountCents: 2, source: "COMMITMENT", estimated: false, confidence: 1, bucket: "expense" },
  ];
  const month = buildMonth({ plannedItems: items, openingBalanceCents: 3 })[0];
  const presented = presentProjection(month, true);

  assert.equal(presented.resultCents, -1);
  assert.equal(presented.cashVariationCents, -1);
  assert.equal(presented.closingBalanceCents, 2);
  assert.equal(Number.isInteger(presented.resultCents), true);
  assert.equal(Number.isInteger(presented.cashVariationCents), true);
  assert.equal(Number.isInteger(presented.closingBalanceCents), true);
});

test("projeção-clareza: mês crítico usa menor saldo projetado, não menor resultado — ordenação divergente", () => {
  const itemsMonthA: ForecastPlannedItem[] = [
    { id: "incomeA", month: "2026-09", label: "Renda", direction: "IN", amountCents: 100000, source: "PLANNED_INCOME", estimated: false, confidence: 1, bucket: "income" },
    { id: "investA", month: "2026-09", label: "Investimento", direction: "OUT", amountCents: 350000, source: "HISTORICAL_ESTIMATE", estimated: false, confidence: 1, bucket: "cash" },
  ];
  const itemsMonthB: ForecastPlannedItem[] = [
    { id: "expenseB", month: "2026-10", label: "Gasto", direction: "OUT", amountCents: 200000, source: "COMMITMENT", estimated: false, confidence: 1, bucket: "expense" },
    { id: "cashInB", month: "2026-10", label: "Entrada extra", direction: "IN", amountCents: 500000, source: "HISTORICAL_ESTIMATE", estimated: false, confidence: 1, bucket: "cash" },
  ];

  const months = buildMonthlyForecast({
    asOfDate,
    cutoffDate: asOfDate,
    openingBalanceCents: 200000,
    plannedItems: [...itemsMonthA, ...itemsMonthB],
  });

  const presented = months.map((m) => presentProjection(m, true));

  assert.equal(presented[0].month, "2026-09");
  assert.equal(presented[0].resultCents, 100000);
  assert.equal(presented[0].closingBalanceCents, -50000);
  assert.equal(presented[0].negativeClosingBalance, true);

  assert.equal(presented[1].month, "2026-10");
  assert.equal(presented[1].resultCents, -200000);
  assert.equal(presented[1].closingBalanceCents, 250000);
  assert.equal(presented[1].operatingDeficit, true);

  const known = presented.filter((p) => p.closingBalanceCents !== null);
  const minByResult = [...known].sort((a, b) => (a.resultCents ?? 0) - (b.resultCents ?? 0))[0];
  const minByClosing = [...known].sort((a, b) => (a.closingBalanceCents ?? 0) - (b.closingBalanceCents ?? 0))[0];

  assert.notEqual(minByResult.month, minByClosing.month);
  assert.equal(minByResult.month, "2026-10");
  assert.equal(minByClosing.month, "2026-09");
});
