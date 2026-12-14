import assert from "node:assert/strict";
import test from "node:test";
import { buildExpenseForecast, type ExpenseForecastInput } from "@/lib/application/planning/expense-forecast-builder";
import { buildHistoricalExpenseForecast } from "@/lib/application/planning/historical-expense-forecast-builder";
import { buildIncomeForecast, type IncomeForecastInput } from "@/lib/application/planning/income-forecast-builder";
import {
  buildMonthlyForecast,
  type ForecastPlannedItem,
  type ForecastRealizedTransaction,
} from "@/lib/application/planning/monthly-forecast-service";

const asOfDate = "2026-09-15";
const baseIncome: IncomeForecastInput = {
  asOfDate,
  cutoffDate: asOfDate,
  profiles: [],
  commitments: [],
  transactions: [],
};
const baseExpenses: ExpenseForecastInput = {
  asOfDate,
  cutoffDate: asOfDate,
  commitments: [],
  recurrences: [],
  creditCardInstallments: [],
  debtInstallments: [],
};

function month(items: ForecastPlannedItem[], realized: ForecastRealizedTransaction[] = [], openingBalanceCents = 0) {
  return buildMonthlyForecast({
    asOfDate,
    cutoffDate: asOfDate,
    openingBalanceCents,
    plannedItems: items,
    realizedTransactions: realized,
  });
}

function historyExpense(amounts: string[], categoryId = "food") {
  const historyMonthsAvailable = ["2026-06", "2026-07", "2026-08"].slice(3 - amounts.length);
  const transactions = amounts.map((amount, index) => ({
    id: `history-${index}`,
    date: `${historyMonthsAvailable[index]}-10`,
    amount,
    categoryId,
    categoryName: categoryId === "food" ? "Mercado" : categoryId,
    direction: "OUT" as const,
    type: "EXPENSE",
    status: "CONFIRMED",
    currency: "BRL",
  }));
  return buildHistoricalExpenseForecast({ asOfDate, cutoffDate: asOfDate, historyMonthsAvailable, transactions });
}

test("01 usuário sem transações recebe seis meses sem itens e confiança LOW", () => {
  const forecast = month([]);
  assert.equal(forecast.length, 6);
  assert.ok(forecast.every((item) => item.sources.length === 0 && item.confidence === "LOW"));
});

test("02 usuário com apenas receita fixa projeta o perfil manual em cada mês", () => {
  const planned = buildIncomeForecast({
    ...baseIncome,
    profiles: [{ id: "salary", startsAt: "2026-09-01", endsAt: null, manualAmount: "3000.00", sourceCategoryId: null }],
  });
  const forecast = month(planned);
  assert.equal(forecast.length, 6);
  assert.ok(forecast.every((item) => item.income.totalCents === 300000));
});

test("03 despesas históricas projetam mediana por categoria", () => {
  const historical = historyExpense(["420.00", "510.00", "470.00"]);
  assert.equal(historical.plannedItems[0].amountCents, 47000);
  assert.equal(historical.plannedItems[0].label, "Mercado");
});

test("04 receita fixa e gastos variáveis compõem resultado e saldo", () => {
  const income = buildIncomeForecast({
    ...baseIncome,
    profiles: [{ id: "salary", startsAt: "2026-09-01", endsAt: null, manualAmount: "3000.00", sourceCategoryId: null }],
  });
  const expenses = historyExpense(["500.00", "500.00", "500.00"]).plannedItems;
  const forecast = month([...income, ...expenses], [], 100000);
  assert.equal(forecast[0].income.totalCents, 300000);
  assert.equal(forecast[0].expenses.totalCents, 50000);
  assert.equal(forecast[0].resultCents, 250000);
  assert.equal(forecast[0].closingBalanceCents, 350000);
});

test("05 compromisso mensal confirmado emite ocorrências futuras", () => {
  const result = buildExpenseForecast({
    ...baseExpenses,
    commitments: [{ id: "rent", name: "Aluguel", amount: "1200.00", cadence: "MONTHLY", nextDate: "2026-09-20", endDate: null, categoryId: "home", status: "CONFIRMED", direction: "OUT" }],
  });
  assert.equal(result.plannedItems.length, 6);
  assert.ok(result.plannedItems.every((item) => item.source === "COMMITMENT" && !item.estimated));
});

test("06 compromisso semanal confirma todas as ocorrências no horizonte", () => {
  const result = buildExpenseForecast({
    ...baseExpenses,
    commitments: [{ id: "weekly", name: "Feira", amount: "75.00", cadence: "WEEKLY", nextDate: "2026-09-16", endDate: "2026-10-01", categoryId: "food", status: "CONFIRMED", direction: "OUT" }],
  });
  assert.deepEqual(result.plannedItems.map((item) => item.month), ["2026-09", "2026-09", "2026-09"]);
});

test("07 recorrência confirmada é projetada como estimativa", () => {
  const result = buildExpenseForecast({
    ...baseExpenses,
    recurrences: [{ id: "rec", merchantName: "Mercado", medianAmount: "200.00", cadence: "MONTHLY", confidence: 0.8, nextExpectedDate: "2026-09-20", status: "CONFIRMED" }],
  });
  assert.equal(result.plannedItems.length, 6);
  assert.ok(result.plannedItems.every((item) => item.estimated && item.source === "RECURRENCE"));
});

test("08 recorrência candidata não entra na projeção", () => {
  const result = buildExpenseForecast({
    ...baseExpenses,
    recurrences: [{ id: "candidate", merchantName: "Talvez", medianAmount: "200.00", cadence: "MONTHLY", confidence: 0.8, nextExpectedDate: "2026-09-20", status: "CANDIDATE" }],
  });
  assert.deepEqual(result.plannedItems, []);
});

test("09 recorrência pausada não entra na projeção", () => {
  const result = buildExpenseForecast({
    ...baseExpenses,
    recurrences: [{ id: "paused", merchantName: "Pausada", medianAmount: "200.00", cadence: "MONTHLY", confidence: 0.8, nextExpectedDate: "2026-09-20", status: "PAUSED" }],
  });
  assert.deepEqual(result.plannedItems, []);
});

test("10 parcelas de cartão usam valores parcelados no caixa, sem reemitir a compra total", () => {
  const result = buildExpenseForecast({
    ...baseExpenses,
    creditCardInstallments: [1, 2, 3].map((number) => ({ installmentId: `part-${number}`, purchaseId: "purchase", number, amount: "300.00", invoiceMonth: `2026-${String(number + 8).padStart(2, "0")}`, invoiceDueDate: null })),
  });
  assert.equal(result.plannedItems.length, 3);
  assert.ok(result.plannedItems.every((item) => item.source === "CARD_INSTALLMENT" && item.bucket === "cash"));
});

test("11 dívida não paga sai do caixa e separa principal de encargos operacionais", () => {
  const result = buildExpenseForecast({
    ...baseExpenses,
    debtInstallments: [{ installmentId: "debt", debtAccountId: "loan", number: 1, dueDate: "2026-10-01", principal: "900.00", interest: "20.00", penalty: "5.00", fee: "5.00", paid: false }],
  });
  assert.equal(result.plannedItems.reduce((sum, item) => sum + item.amountCents, 0), 93000);
  assert.equal(result.plannedItems.find((item) => item.bucket === "cash")?.amountCents, 90000);
  assert.equal(result.plannedItems.find((item) => item.bucket === "expense")?.amountCents, 3000);
});

test("12 transferências são neutras para receita, despesa e saldo projetado", () => {
  const forecast = month([], [{ id: "transfer", date: "2026-09-10", amount: "500.00", direction: "OUT", type: "TRANSFER", isTransfer: true }], 10000);
  assert.equal(forecast[0].income.totalCents, 0);
  assert.equal(forecast[0].expenses.totalCents, 0);
  assert.equal(forecast[0].closingBalanceCents, 10000);
});

test("13 dezembro atravessa corretamente para janeiro, fevereiro e demais meses", () => {
  const forecast = buildMonthlyForecast({ asOfDate: "2026-12-15", cutoffDate: "2026-12-15", openingBalanceCents: 0 });
  assert.deepEqual(forecast.map((item) => item.month), ["2026-12", "2027-01", "2027-02", "2027-03", "2027-04", "2027-05"]);
});

test("14 mês atual soma realizado até o corte e prevê somente a receita manual restante", () => {
  const planned = buildIncomeForecast({
    ...baseIncome,
    profiles: [{ id: "salary", startsAt: "2026-09-01", endsAt: null, manualAmount: "3000.00", sourceCategoryId: null }],
    transactions: [{ id: "received", date: "2026-09-10", amount: "1000.00", categoryId: "salary", direction: "IN", type: "INCOME", status: "CONFIRMED" }],
  });
  const forecast = month(planned, [{ id: "received", date: "2026-09-10", amount: "1000.00", direction: "IN", type: "INCOME" }]);
  assert.equal(forecast[0].income.realizedCents, 100000);
  assert.equal(forecast[0].income.confirmedCents, 200000);
  assert.equal(forecast[0].income.totalCents, 300000);
});

test("15 histórico usa mediana e reduz influência de gasto excepcional", () => {
  const result = historyExpense(["420.00", "470.00", "2400.00"]);
  assert.equal(result.plannedItems[0].amountCents, 47000);
});

test("16 resultado negativo e saldo de fechamento negativo são representados", () => {
  const planned: ForecastPlannedItem[] = [
    { id: "income", month: "2026-09", label: "Renda", direction: "IN", amountCents: 10000, source: "PLANNED_INCOME", estimated: false, confidence: 1, bucket: "income" },
    { id: "expense", month: "2026-09", label: "Conta", direction: "OUT", amountCents: 30000, source: "COMMITMENT", estimated: false, confidence: 1, bucket: "expense" },
  ];
  const forecast = month(planned, [], 5000);
  assert.equal(forecast[0].resultCents, -20000);
  assert.equal(forecast[0].closingBalanceCents, -15000);
});

test("17 compromisso deixa de gerar ocorrências depois do endDate", () => {
  const result = buildExpenseForecast({
    ...baseExpenses,
    commitments: [{ id: "ends", name: "Curso", amount: "100.00", cadence: "MONTHLY", nextDate: "2026-09-20", endDate: "2026-10-31", categoryId: null, status: "CONFIRMED", direction: "OUT" }],
  });
  assert.deepEqual(result.plannedItems.map((item) => item.month), ["2026-09", "2026-10"]);
});

test("18 transações excluídas não entram no fluxo realizado", () => {
  const forecast = month([], [{ id: "deleted", date: "2026-09-10", amount: "500.00", direction: "OUT", type: "EXPENSE", deletedAt: "2026-09-11" }]);
  assert.equal(forecast[0].expenses.totalCents, 0);
  assert.equal(forecast[0].cashSurplusCents, 0);
});

test("19 investimentos e reembolsos alteram caixa, mas mantêm a semântica operacional", () => {
  const forecast = month([], [
    { id: "investment", date: "2026-09-10", amount: "200.00", direction: "OUT", type: "INVESTMENT", isInvestment: true },
    { id: "refund", date: "2026-09-11", amount: "50.00", direction: "IN", type: "REFUND", isRefund: true },
  ]);
  assert.equal(forecast[0].income.totalCents, 0);
  assert.equal(forecast[0].expenses.totalCents, 0);
  assert.equal(forecast[0].cashSurplusCents, -15000);
});

test("20 múltiplas fontes somam no mesmo mês mantendo buckets e origens", () => {
  const income = buildIncomeForecast({
    ...baseIncome,
    profiles: [{ id: "salary", startsAt: "2026-09-01", endsAt: null, manualAmount: "3000.00", sourceCategoryId: null }],
  });
  const expense = buildExpenseForecast({
    ...baseExpenses,
    commitments: [{ id: "rent", name: "Aluguel", amount: "1000.00", cadence: "MONTHLY", nextDate: "2026-09-20", endDate: null, categoryId: null, status: "CONFIRMED", direction: "OUT" }],
  });
  const historical = historyExpense(["400.00", "400.00", "400.00"]);
  const forecast = month([...income, ...expense.plannedItems, ...historical.plannedItems]);
  assert.equal(forecast[0].income.totalCents, 300000);
  assert.equal(forecast[0].expenses.confirmedCents, 100000);
  assert.equal(forecast[0].expenses.estimatedCents, 40000);
  assert.ok(new Set(forecast[0].sources.map((item) => item.source)).size >= 3);
});

test("21 compromisso e recorrência idênticos usam precedência; coincidência incerta preserva itens e diagnóstico", () => {
  const exact = buildExpenseForecast({
    ...baseExpenses,
    commitments: [{ id: "rent", name: "Luz", amount: "100.00", cadence: "MONTHLY", nextDate: "2026-09-20", endDate: null, categoryId: null, status: "CONFIRMED", direction: "OUT" }],
    recurrences: [{ id: "rec", merchantName: "Luz", medianAmount: "100.00", cadence: "MONTHLY", confidence: 0.8, nextExpectedDate: "2026-09-20", status: "CONFIRMED" }],
  });
  assert.equal(exact.plannedItems.filter((item) => item.month === "2026-09").length, 1);
  assert.equal(exact.plannedItems.find((item) => item.month === "2026-09")?.source, "COMMITMENT");

  const ambiguous = buildExpenseForecast({
    ...baseExpenses,
    commitments: [{ id: "gym", name: "Academia", amount: "100.00", cadence: "MONTHLY", nextDate: "2026-09-20", endDate: null, categoryId: null, status: "CONFIRMED", direction: "OUT" }],
    recurrences: [{ id: "market", merchantName: "Mercado", medianAmount: "100.00", cadence: "MONTHLY", confidence: 0.8, nextExpectedDate: "2026-09-20", status: "CONFIRMED" }],
  });
  assert.equal(ambiguous.plannedItems.filter((item) => item.month === "2026-09").length, 2);
  assert.ok(ambiguous.diagnoses.some((item) => item.month === "2026-09"));
});

test("22 vínculo explícito por ID remove histórico vinculado; coincidência sem ID fica explicada", () => {
  const result = buildHistoricalExpenseForecast({
    asOfDate,
    cutoffDate: asOfDate,
    historyMonthsAvailable: ["2026-06", "2026-07", "2026-08"],
    transactions: [
      ...["2026-06", "2026-07", "2026-08"].map((monthName, index) => ({ id: `linked-${index}`, date: `${monthName}-10`, amount: "100.00", categoryId: "food", categoryName: "Mercado", direction: "OUT" as const, type: "EXPENSE", status: "CONFIRMED" })),
      ...["2026-06", "2026-07", "2026-08"].map((monthName, index) => ({ id: `other-${index}`, date: `${monthName}-11`, amount: "50.00", categoryId: "food", categoryName: "Mercado", direction: "OUT" as const, type: "EXPENSE", status: "CONFIRMED" })),
    ],
    excludedTransactionIds: ["linked-0", "linked-1", "linked-2"],
  });
  assert.equal(result.plannedItems.find((item) => item.month === "2026-10")?.amountCents, 5000);
});

test("23 histórico de um mês usa o único mês e confiança LOW", () => {
  const result = historyExpense(["500.00"]);
  const item = result.plannedItems.find((row) => row.month === "2026-10");
  assert.equal(item?.amountCents, 50000);
  assert.equal(item?.confidence, 0.25);
});

test("24 histórico de dois meses usa mediana dos dois e confiança MEDIUM", () => {
  const result = historyExpense(["400.00", "600.00"]);
  const item = result.plannedItems.find((row) => row.month === "2026-10");
  assert.equal(item?.amountCents, 50000);
  assert.equal(item?.confidence, 0.5);
});

test("25 histórico de três meses usa mediana e confiança HIGH; saldo é encadeado", () => {
  const result = historyExpense(["420.00", "510.00", "470.00"]);
  const forecast = month(result.plannedItems, [], 200000);
  assert.equal(forecast[0].expenses.estimatedCents, 47000);
  assert.equal(forecast[0].openingBalanceCents, 200000);
  assert.equal(forecast[0].closingBalanceCents, 153000);
  assert.equal(forecast[1].openingBalanceCents, forecast[0].closingBalanceCents);
  for (const row of forecast) {
    assert.equal(row.closingBalanceCents, row.openingBalanceCents + row.cashSurplusCents);
    assert.equal(row.income.totalCents, row.income.realizedCents + row.income.confirmedCents + row.income.estimatedCents);
    assert.equal(row.expenses.totalCents, row.expenses.realizedCents + row.expenses.confirmedCents + row.expenses.estimatedCents);
  }
});
