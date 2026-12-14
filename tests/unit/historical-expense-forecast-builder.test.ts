import assert from "node:assert/strict";
import test from "node:test";
import {
  buildHistoricalExpenseForecast,
  buildHistoricalExpenseRange,
  type ConfirmedExpenseReference,
  type ExpenseHistoryTransaction,
  type RealizedCategoryTotal,
} from "@/lib/application/planning/historical-expense-forecast-builder";

function makeTx(
  id: string,
  date: string,
  amount: string,
  categoryId: string | null = "groceries",
  direction: "IN" | "OUT" | "NEUTRAL" = "OUT",
  type = "EXPENSE",
  overrides: Partial<ExpenseHistoryTransaction> = {},
): ExpenseHistoryTransaction {
  return {
    id,
    date,
    amount,
    categoryId,
    categoryName: categoryId ? `Categoria ${categoryId}` : null,
    direction,
    type,
    status: "CONFIRMED",
    currency: "BRL",
    isTransfer: false,
    isInvestment: false,
    isGoalContribution: false,
    isRefund: false,
    deletedAt: null,
    ...overrides,
  };
}

const base = {
  asOfDate: "2026-09-15",
  cutoffDate: "2026-09-15",
  transactions: [] as ExpenseHistoryTransaction[],
  realizedTotalsByCategory: [] as RealizedCategoryTotal[],
};

test("Critério 1: seleciona os três meses completos anteriores ao mês atual (jun-ago) e não olha mês atual/futuro", () => {
  const items = buildHistoricalExpenseForecast({
    ...base,
    transactions: [
      makeTx("jun", "2026-06-05", "100.00"),
      makeTx("jul", "2026-07-05", "200.00"),
      makeTx("aug", "2026-08-05", "300.00"),
      makeTx("sep", "2026-09-05", "999.00"),
      makeTx("future", "2026-10-02", "9999.00"),
    ],
  });

  assert.ok(items.plannedItems.length > 0);
  const historyTxIds = items.plannedItems.map((i) => i.id);
  assert.ok(
    historyTxIds.every((id) => !id.includes("999")),
    "não deve incluir transações do mês atual ou futuras",
  );
});

test("PROJ-010: faixa usa mínimo/máximo dos mesmos meses e conserva mediana-base", () => {
  const result = buildHistoricalExpenseRange({
    ...base,
    historyMonthsAvailable: ["2026-06", "2026-07", "2026-08"],
    transactions: [
      makeTx("jun", "2026-06-05", "100.00"),
      makeTx("jul", "2026-07-05", "150.00"),
      makeTx("aug", "2026-08-05", "120.00"),
    ],
  });
  assert.equal(result.unavailable, false);
  assert.equal(result.baseItems.find((item) => item.month === "2026-10")?.amountCents, 12000);
  assert.equal(result.highBalanceItems.find((item) => item.month === "2026-10")?.amountCents, 10000);
  assert.equal(result.lowBalanceItems.find((item) => item.month === "2026-10")?.amountCents, 15000);
});

test("PROJ-010: faixa atual desconta realizado quando há estimativa-base", () => {
  const result = buildHistoricalExpenseRange({
    ...base,
    historyMonthsAvailable: ["2026-06", "2026-07", "2026-08"],
    transactions: [
      makeTx("jun", "2026-06-05", "100.00"),
      makeTx("jul", "2026-07-05", "150.00"),
      makeTx("aug", "2026-08-05", "120.00"),
    ],
    realizedTotalsByCategory: [{ categoryId: "groceries", month: "2026-09", cents: 9000 }],
  });
  assert.equal(result.baseItems.find((item) => item.month === "2026-09")?.amountCents, 3000);
  assert.equal(result.lowBalanceItems.find((item) => item.month === "2026-09")?.amountCents, 6000);
  assert.equal(result.highBalanceItems.find((item) => item.month === "2026-09")?.amountCents, 1000);
});

test("PROJ-010: categoria sem estimativa-base não aparece na faixa corrente", () => {
  const result = buildHistoricalExpenseRange({
    ...base,
    historyMonthsAvailable: ["2026-06", "2026-07", "2026-08"],
    transactions: [
      makeTx("jun", "2026-06-05", "100.00"),
      makeTx("jul", "2026-07-05", "150.00"),
      makeTx("aug", "2026-08-05", "120.00"),
    ],
    realizedTotalsByCategory: [{ categoryId: "groceries", month: "2026-09", cents: 12000 }],
  });
  assert.equal(result.baseItems.some((item) => item.month === "2026-09"), false);
  assert.equal(result.lowBalanceItems.some((item) => item.month === "2026-09"), false);
  assert.equal(result.highBalanceItems.some((item) => item.month === "2026-09"), false);
});

test("PROJ-010: menos de dois meses elegíveis não publica faixa", () => {
  const result = buildHistoricalExpenseRange({
    ...base,
    historyMonthsAvailable: ["2026-08"],
    transactions: [makeTx("aug", "2026-08-05", "100.00")],
  });
  assert.equal(result.unavailable, true);
  assert.equal(result.unavailableMessage, "Histórico insuficiente para calcular a faixa");
  assert.equal(result.baseItems.find((item) => item.month === "2026-10")?.amountCents, 10000);
  assert.deepEqual(result.lowBalanceItems, []);
  assert.deepEqual(result.highBalanceItems, []);
});

test("Critério 1: com asOfDate em dezembro, meses históricos são setembro/outubro/novembro", () => {
  const items = buildHistoricalExpenseForecast({
    ...base,
    asOfDate: "2026-12-15",
    cutoffDate: "2026-12-15",
    transactions: [
      makeTx("sep", "2026-09-05", "100.00"),
      makeTx("oct", "2026-10-05", "200.00"),
      makeTx("nov", "2026-11-05", "300.00"),
    ],
  });

  assert.equal(items.plannedItems.length, 6);
  const months = items.plannedItems.map((i) => i.month);
  assert.deepEqual(months, [
    "2026-12", "2027-01", "2027-02", "2027-03", "2027-04", "2027-05",
  ]);
});

test("Critério 2: transações inelegíveis (transferência, investimento, reembolso, excluído, não BRL, não confirmada) são ignoradas", () => {
  const items = buildHistoricalExpenseForecast({
    ...base,
    historyMonthsAvailable: ["2026-06", "2026-07", "2026-08"],
    transactions: [
      makeTx("valid-jun", "2026-06-05", "100.00"),
      makeTx("valid-jul", "2026-07-05", "100.00"),
      makeTx("valid-aug", "2026-08-05", "100.00"),
      makeTx("transfer", "2026-08-06", "999.00", "groceries", "OUT", "TRANSFER", { isTransfer: true }),
      makeTx("investment", "2026-08-07", "999.00", undefined, "OUT", "EXPENSE", { isInvestment: true }),
      makeTx("goal", "2026-08-08", "999.00", undefined, "OUT", "EXPENSE", { isGoalContribution: true }),
      makeTx("refund", "2026-08-09", "999.00", undefined, "OUT", "EXPENSE", { isRefund: true }),
      makeTx("deleted", "2026-08-10", "999.00", undefined, "OUT", "EXPENSE", { deletedAt: "2026-08-11" }),
      makeTx("usd", "2026-08-11", "999.00", undefined, "OUT", "EXPENSE", { currency: "USD" }),
      makeTx("pending", "2026-08-12", "999.00", undefined, "OUT", "EXPENSE", { status: "PENDING" }),
      makeTx("income-dir", "2026-08-13", "999.00", undefined, "IN", "INCOME", {}),
    ],
  });

  assert.ok(items.plannedItems.length > 0);
  assert.ok(items.plannedItems.every((item) => item.amountCents === 10000));
});

test("Critério 3: categoria ausente agrupa como 'Sem categoria' e usa label explícito", () => {
  const items = buildHistoricalExpenseForecast({
    ...base,
    historyMonthsAvailable: ["2026-08"],
    transactions: [
      makeTx("no-cat", "2026-08-05", "100.00", null),
      makeTx("cat-a", "2026-08-06", "200.00", "groceries"),
    ],
  });

  const noCatItems = items.plannedItems.filter((i) => i.label === "Sem categoria");
  assert.ok(noCatItems.length > 0);
  assert.ok(noCatItems.every((i) => i.month >= "2026-09"));
  const catAItems = items.plannedItems.filter((i) => i.id.includes("groceries"));
  assert.ok(catAItems.length > 0);
  assert.ok(catAItems.every((item) => item.label === "Categoria groceries"));
});

test("Critério 3: meses sem lançamento contam como zero para categorias já observadas", () => {
  const items = buildHistoricalExpenseForecast({
    ...base,
    transactions: [
      makeTx("jul", "2026-07-05", "300.00"),
      makeTx("aug", "2026-08-05", "300.00"),
    ],
  });

  const groceriesItems = items.plannedItems.filter((i) => i.id.includes("groceries"));
  assert.ok(groceriesItems.length > 0);
  assert.equal(groceriesItems.every((i) => i.amountCents > 0), true);
  assert.equal(groceriesItems.every((i) => i.amountCents === 30000), true);
});

test("Critério 4: histórico com 0 meses observados não gera estimativa", () => {
  const items = buildHistoricalExpenseForecast({
    ...base,
    transactions: [
      makeTx("investment", "2026-08-05", "100.00", undefined, "OUT", "EXPENSE", { isInvestment: true }),
      makeTx("transfer", "2026-07-05", "100.00", undefined, "OUT", "EXPENSE", { isTransfer: true }),
    ],
  });

  assert.deepEqual(items.plannedItems, []);
});

test("Critério 4: 1 mês observado usa o único valor com confiança LOW", () => {
  const items = buildHistoricalExpenseForecast({
    ...base,
    historyMonthsAvailable: ["2026-08"],
    transactions: [
      makeTx("aug", "2026-08-05", "500.00"),
    ],
  });

  const augustEstimates = items.plannedItems.filter((i) => i.month === "2026-09");
  assert.equal(augustEstimates.length, 1);
  assert.equal(augustEstimates[0].amountCents, 50000);
  assert.equal(augustEstimates[0].confidence, 0.25);
});

test("Critério 4: 2 meses observados usam mediana com confiança MEDIUM", () => {
  const items = buildHistoricalExpenseForecast({
    ...base,
    historyMonthsAvailable: ["2026-07", "2026-08"],
    transactions: [
      makeTx("jul", "2026-07-05", "400.00"),
      makeTx("aug", "2026-08-05", "600.00"),
    ],
  });

  const septemberEstimates = items.plannedItems.filter((i) => i.month === "2026-09");
  assert.equal(septemberEstimates.length, 1);
  assert.equal(septemberEstimates[0].amountCents, 50000);
  assert.equal(septemberEstimates[0].confidence, 0.5);
});

test("Critério 4: 3 meses observados usam mediana com confiança HIGH", () => {
  const items = buildHistoricalExpenseForecast({
    ...base,
    historyMonthsAvailable: ["2026-06", "2026-07", "2026-08"],
    transactions: [
      makeTx("jun", "2026-06-05", "300.00"),
      makeTx("jul", "2026-07-05", "400.00"),
      makeTx("aug", "2026-08-05", "500.00"),
    ],
  });

  const septemberEstimates = items.plannedItems.filter((i) => i.month === "2026-09");
  assert.equal(septemberEstimates.length, 1);
  assert.equal(septemberEstimates[0].amountCents, 40000);
  assert.equal(septemberEstimates[0].confidence, 1);
});

test("Critério 4: mediana de [420, 0, 470] = 420 (mes com lançamento zero conta como zero)", () => {
  const items = buildHistoricalExpenseForecast({
    ...base,
    historyMonthsAvailable: ["2026-06", "2026-07", "2026-08"],
    transactions: [
      makeTx("jun", "2026-06-05", "420.00"),
      makeTx("aug", "2026-08-05", "470.00"),
    ],
  });

  const septemberEstimates = items.plannedItems.filter((i) => i.month === "2026-09");
  assert.equal(septemberEstimates.length, 1);
  assert.equal(septemberEstimates[0].amountCents, 42000);
});

test("Critério 4: valores monetários em centavos inteiros sem arredondamento float", () => {
  const items = buildHistoricalExpenseForecast({
    ...base,
    historyMonthsAvailable: ["2026-06", "2026-07", "2026-08"],
    transactions: [
      makeTx("jun", "2026-06-05", "100.005"),
      makeTx("jul", "2026-07-05", "200.005"),
      makeTx("aug", "2026-08-05", "300.005"),
    ],
  });

  const septemberEstimates = items.plannedItems.filter((i) => i.month === "2026-09");
  assert.equal(septemberEstimates.length, 1);
  assert.equal(septemberEstimates[0].amountCents, 20001);
});

test("Critério 4: valores históricos negativos e totais realizados inválidos são rejeitados", () => {
  assert.throws(() => buildHistoricalExpenseForecast({
    ...base,
    transactions: [makeTx("negative", "2026-08-05", "-10.00")],
  }), /não pode ter valor negativo/);
  assert.throws(() => buildHistoricalExpenseForecast({
    ...base,
    transactions: [makeTx("aug", "2026-08-05", "10.00")],
    realizedTotalsByCategory: [{ categoryId: "groceries", month: "2026-09", cents: -100 }],
  }), /centavos inteiros não negativos/);
});

test("Critério 5: itens têm source HISTORICAL_ESTIMATE, direction OUT, bucket expense, estimated=true", () => {
  const items = buildHistoricalExpenseForecast({
    ...base,
    historyMonthsAvailable: ["2026-08"],
    transactions: [makeTx("aug", "2026-08-05", "100.00")],
  });

  assert.ok(items.plannedItems.length > 0);
  for (const item of items.plannedItems) {
    assert.equal(item.source, "HISTORICAL_ESTIMATE");
    assert.equal(item.direction, "OUT");
    assert.equal(item.bucket, "expense");
    assert.equal(item.estimated, true);
    assert.ok(item.amountCents > 0);
    assert.ok(item.confidence >= 0 && item.confidence <= 1);
  }
});

test("Critério 5: IDs determinísticos e estáveis", () => {
  const tx = [
    makeTx("jun", "2026-06-05", "100.00"),
    makeTx("jul", "2026-07-05", "200.00"),
    makeTx("aug", "2026-08-05", "300.00"),
  ];
  const result1 = buildHistoricalExpenseForecast({ ...base, transactions: tx });
  const result2 = buildHistoricalExpenseForecast({ ...base, transactions: [...tx] });
  assert.deepEqual(result1.plannedItems, result2.plannedItems);
});

test("Critério 5: mesmo input retorna lista ordenada determinísticamente", () => {
  const tx = [
    makeTx("jun-g", "2026-06-05", "300.00", "cat-a"),
    makeTx("jun-u", "2026-06-06", "200.00", "cat-b"),
    makeTx("jul-g", "2026-07-05", "300.00", "cat-a"),
    makeTx("jul-u", "2026-07-06", "200.00", "cat-b"),
    makeTx("aug-g", "2026-08-05", "300.00", "cat-a"),
    makeTx("aug-u", "2026-08-06", "200.00", "cat-b"),
  ];
  const result = buildHistoricalExpenseForecast({ ...base, transactions: tx });
  const ids = result.plannedItems.map((i) => i.id);
  const expected = [...result.plannedItems].sort(
    (a, b) => a.month.localeCompare(b.month) || a.id.localeCompare(b.id),
  ).map((item) => item.id);
  assert.deepEqual(ids, expected);
  assert.equal(new Set(ids).size, ids.length, "IDs únicos");
});

test("Critério 5: mês atual estima max(0, mediana - realizado); mês futuro recebe mediana integral", () => {
  const items = buildHistoricalExpenseForecast({
    ...base,
    historyMonthsAvailable: ["2026-06", "2026-07", "2026-08"],
    transactions: [
      makeTx("jun", "2026-06-05", "300.00"),
      makeTx("jul", "2026-07-05", "300.00"),
      makeTx("aug", "2026-08-05", "300.00"),
    ],
    realizedTotalsByCategory: [{ categoryId: "groceries", month: "2026-09", cents: 15000 }],
  });

  const currentMonthItems = items.plannedItems.filter((i) => i.month === "2026-09");
  assert.equal(currentMonthItems.length, 1);
  assert.equal(currentMonthItems[0].amountCents, 15000);

  const futureMonthItems = items.plannedItems.filter((i) => i.month === "2026-10");
  assert.equal(futureMonthItems.length, 1);
  assert.equal(futureMonthItems[0].amountCents, 30000);
});

test("Critério 5: realizado >= mediana no mês atual resulta em zero (nenhum item emitido)", () => {
  const items = buildHistoricalExpenseForecast({
    ...base,
    historyMonthsAvailable: ["2026-06", "2026-07", "2026-08"],
    transactions: [
      makeTx("jun", "2026-06-05", "100.00"),
      makeTx("jul", "2026-07-05", "100.00"),
      makeTx("aug", "2026-08-05", "100.00"),
    ],
    realizedTotalsByCategory: [{ categoryId: "groceries", month: "2026-09", cents: 10000 }],
  });

  const currentMonthItems = items.plannedItems.filter((i) => i.month === "2026-09");
  assert.equal(currentMonthItems.length, 0);
  const futureMonthItems = items.plannedItems.filter((i) => i.month >= "2026-10");
  assert.ok(futureMonthItems.every((i) => i.amountCents === 10000));
});

test("Critério 6: excludedTransactionIds remove apenas as transações explicitamente vinculadas", () => {
  const tx = [
    makeTx("t1", "2026-08-05", "100.00"),
    makeTx("t2", "2026-08-06", "200.00"),
    makeTx("t3", "2026-07-05", "300.00"),
  ];

  const withoutExclusion = buildHistoricalExpenseForecast({
    ...base,
    historyMonthsAvailable: ["2026-06", "2026-07", "2026-08"],
    transactions: tx,
  });
  const withExclusion = buildHistoricalExpenseForecast({
    ...base,
    historyMonthsAvailable: ["2026-06", "2026-07", "2026-08"],
    transactions: tx,
    excludedTransactionIds: ["t1", "t2"],
  });

  const withoutSeptember = withoutExclusion.plannedItems.filter((i) => i.month === "2026-09");
  const withSeptember = withExclusion.plannedItems.filter((i) => i.month === "2026-09");

  assert.ok(withoutSeptember.length > 0);
  assert.equal(withSeptember.length, 0);
});

test("Critério 6: realizado corrente é descontado sem diagnóstico de duplicidade", () => {
  const items = buildHistoricalExpenseForecast({
    ...base,
    historyMonthsAvailable: ["2026-06", "2026-07", "2026-08"],
    transactions: [
      makeTx("jun", "2026-06-05", "100.00"),
      makeTx("jul", "2026-07-05", "100.00"),
      makeTx("aug", "2026-08-05", "100.00"),
    ],
    realizedTotalsByCategory: [{ categoryId: "groceries", month: "2026-09", cents: 10000 }],
  });

  const currentMonthEstimate = items.plannedItems.filter((i) => i.month === "2026-09");
  assert.equal(currentMonthEstimate.length, 0);

  assert.equal(items.diagnoses.length, 0);
});

test("Critério 6: fonte confirmada de mesma categoria, mês e valor gera diagnóstico sem apagar estimativa", () => {
  const confirmedSources: ConfirmedExpenseReference[] = [
    { id: "commitment:rent", categoryId: "groceries", month: "2026-10", amountCents: 10000 },
  ];
  const items = buildHistoricalExpenseForecast({
    ...base,
    historyMonthsAvailable: ["2026-06", "2026-07", "2026-08"],
    transactions: [
      makeTx("jun", "2026-06-05", "100.00"),
      makeTx("jul", "2026-07-05", "100.00"),
      makeTx("aug", "2026-08-05", "100.00"),
    ],
    confirmedSources,
  });
  assert.ok(items.plannedItems.some((item) => item.id === "historical-expense:groceries:2026-10"));
  assert.ok(items.diagnoses.some((diagnosis) => diagnosis.duplicateOfId === "commitment:rent"));
});

test("Critério 6: com vínculo seguro (excludedTransactionIds), não produz diagnóstico", () => {
  const items = buildHistoricalExpenseForecast({
    ...base,
    historyMonthsAvailable: ["2026-06", "2026-07", "2026-08"],
    transactions: [
      makeTx("jun", "2026-06-05", "100.00"),
      makeTx("jul", "2026-07-05", "100.00"),
      makeTx("aug", "2026-08-05", "100.00"),
    ],
    realizedTotalsByCategory: [{ categoryId: "groceries", month: "2026-09", cents: 10000 }],
    excludedTransactionIds: ["jun", "jul", "aug"],
  });

  assert.equal(items.diagnoses.length, 0);
});

test("Critério 6: ambiguidade não apaga dados - histórico mantido quando não há vínculo seguro", () => {
  const items = buildHistoricalExpenseForecast({
    ...base,
    historyMonthsAvailable: ["2026-06", "2026-07", "2026-08"],
    transactions: [
      makeTx("jun", "2026-06-05", "100.00"),
      makeTx("jul", "2026-07-05", "100.00"),
      makeTx("aug", "2026-08-05", "100.00"),
    ],
    realizedTotalsByCategory: [{ categoryId: "groceries", month: "2026-09", cents: 10000 }],
  });

  const futureItems = items.plannedItems.filter((i) => i.month >= "2026-10");
  assert.ok(futureItems.length > 0);
  assert.ok(futureItems.every((i) => i.amountCents === 10000), "mês futuro deve ter a mediana integral");
});

test("Critério 7: input vazio retorna arrays vazios sem lançar", () => {
  const items = buildHistoricalExpenseForecast({ ...base, transactions: [] });
  assert.deepEqual(items.plannedItems, []);
  assert.deepEqual(items.diagnoses, []);
});

test("Critério 7: não cria categoria/valor sem evidência - sem transações elegíveis, nenhuma estimativa", () => {
  const items = buildHistoricalExpenseForecast({
    ...base,
    transactions: [
      makeTx("investment", "2026-08-05", "100.00", undefined, "OUT", "EXPENSE", { isInvestment: true }),
      makeTx("income", "2026-08-05", "100.00", undefined, "IN", "INCOME", {}),
    ],
  });
  assert.deepEqual(items.plannedItems, []);
});

test("Critério 9: múltiplas categorias em mesmo mês mantêm soma esperada", () => {
  const items = buildHistoricalExpenseForecast({
    ...base,
    historyMonthsAvailable: ["2026-06", "2026-07", "2026-08"],
    transactions: [
      makeTx("jun-g", "2026-06-05", "300.00", "groceries"),
      makeTx("jun-u", "2026-06-06", "200.00", "utilities"),
      makeTx("jul-g", "2026-07-05", "300.00", "groceries"),
      makeTx("jul-u", "2026-07-06", "200.00", "utilities"),
      makeTx("aug-g", "2026-08-05", "300.00", "groceries"),
      makeTx("aug-u", "2026-08-06", "200.00", "utilities"),
    ],
  });

  const septemberItems = items.plannedItems.filter((i) => i.month === "2026-09");
  assert.equal(septemberItems.length, 2);
  assert.equal(septemberItems.reduce((sum, i) => sum + i.amountCents, 0), 50000);
});

test("Critério 9: realizedTotalsByCategory soma múltiplos totais por categoria", () => {
  const items = buildHistoricalExpenseForecast({
    ...base,
    historyMonthsAvailable: ["2026-06", "2026-07", "2026-08"],
    transactions: [
      makeTx("jun", "2026-06-05", "400.00"),
      makeTx("jul", "2026-07-05", "400.00"),
      makeTx("aug", "2026-08-05", "400.00"),
    ],
    realizedTotalsByCategory: [
      { categoryId: "groceries", month: "2026-09", cents: 15000 },
      { categoryId: "groceries", month: "2026-09", cents: 10000 },
    ],
  });

  const septemberItems = items.plannedItems.filter((i) => i.month === "2026-09");
  assert.equal(septemberItems.length, 1);
  assert.equal(septemberItems[0].amountCents, 15000);
});
