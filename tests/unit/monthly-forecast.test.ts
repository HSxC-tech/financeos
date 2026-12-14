import assert from "node:assert/strict";
import test from "node:test";
import { Prisma } from "@prisma/client";
import {
  buildMonthlyForecast,
  buildForecastPlan,
  financeDay,
  monthConfidence,
  nextYearMonths,
  toCents,
  CONFIDENCE_HIGH_THRESHOLD,
  CONFIDENCE_MEDIUM_THRESHOLD,
  type ForecastPlannedItem,
  type ForecastRealizedTransaction,
} from "@/lib/application/planning/monthly-forecast-service";

test("Critério 1: gera exatamente seis meses consecutivos YYYY-MM incluindo virada Dez->Jan", () => {
  const plan = buildForecastPlan({ asOfDate: "2026-12-15", openingBalanceCents: 0 });
  assert.deepEqual(plan.months, [
    "2026-12",
    "2027-01",
    "2027-02",
    "2027-03",
    "2027-04",
    "2027-05",
  ]);
  assert.equal(plan.currentMonth, "2026-12");
});

test("Critério 1 – nextYearMonths avança ano sem somar 30 dias", () => {
  assert.deepEqual(nextYearMonths("2026-12", 6), [
    "2026-12",
    "2027-01",
    "2027-02",
    "2027-03",
    "2027-04",
    "2027-05",
  ]);
  assert.deepEqual(nextYearMonths("2026-01", 6), [
    "2026-01",
    "2026-02",
    "2026-03",
    "2026-04",
    "2026-05",
    "2026-06",
  ]);
});

test("Critério 4 – toCents converte Decimal para inteiro sem float intermediario (arredondamento half-up)", () => {
  assert.equal(toCents(new Prisma.Decimal("1234.56")), 123456);
  assert.equal(toCents("99.999"), 10000); // 99.999 -> 100.00 -> 10000
  assert.equal(toCents("0.01"), 1);
  assert.equal(toCents("-0.005"), 1); // |−0.01| (half-up) -> 1 centavo
  assert.equal(toCents("-2.505"), 251); // |−2.51| (half-up) -> 251
  assert.doesNotThrow(() => toCents("R$ 1.234,5")); // normaliza e cabe em inteiro seguro
  assert.throws(() => toCents("9007199254740999.99"), /faixa inteira segura/);
});

test("Critério 2 – realizado + confirmado + estimado = total em cada agrupamento", () => {
  const realized: ForecastRealizedTransaction[] = [
    { id: "r1", date: "2026-09-01", amount: "1000.00", direction: "IN", type: "INCOME" },
    { id: "r2", date: "2026-09-05", amount: "400.00", direction: "OUT", type: "EXPENSE" },
  ];
  const planned: ForecastPlannedItem[] = [
    { id: "p1", month: "2026-10", label: "salario", direction: "IN", amountCents: 50000, source: "PLANNED_INCOME", estimated: false, confidence: 1, bucket: "income" },
    { id: "p2", month: "2026-10", label: "luz", direction: "OUT", amountCents: 15000, source: "COMMITMENT", estimated: true, confidence: 0.6, bucket: "expense" },
  ];
  const forecast = buildMonthlyForecast({ asOfDate: "2026-09-15", cutoffDate: "2026-09-30", openingBalanceCents: 100000, realizedTransactions: realized, plannedItems: planned });

  const sept = forecast[0];
  assert.equal(sept.income.realizedCents + sept.income.confirmedCents + sept.income.estimatedCents, sept.income.totalCents);
  assert.equal(sept.expenses.realizedCents + sept.expenses.confirmedCents + sept.expenses.estimatedCents, sept.expenses.totalCents);

  const oct = forecast[1];
  assert.equal(oct.income.realizedCents + oct.income.confirmedCents + oct.income.estimatedCents, oct.income.totalCents);
  assert.equal(oct.expenses.realizedCents + oct.expenses.confirmedCents + oct.expenses.estimatedCents, oct.expenses.totalCents);

  assert.equal(sept.income.totalCents, 100000);
  assert.equal(sept.income.realizedCents, 100000);
  assert.equal(sept.expenses.realizedCents, 40000);
  assert.equal(sept.expenses.totalCents, 40000);

  assert.equal(oct.income.confirmedCents, 50000);
  assert.equal(oct.expenses.estimatedCents, 15000);
});

test("Critério 3 – closing = opening + cashSurplus; abertura do mês seguinte = fechamento anterior", () => {
  const realized: ForecastRealizedTransaction[] = [
    { id: "r1", date: "2026-09-01", amount: "300.00", direction: "OUT", type: "EXPENSE" },
  ];
  const forecast = buildMonthlyForecast({ asOfDate: "2026-09-15", cutoffDate: "2026-09-30", openingBalanceCents: 100000, realizedTransactions: realized });

  assert.equal(forecast[0].openingBalanceCents, 100000);
  assert.equal(forecast[0].cashSurplusCents, -30000);
  assert.equal(forecast[0].closingBalanceCents, 70000);
  assert.equal(forecast[1].openingBalanceCents, forecast[0].closingBalanceCents);
  assert.equal(forecast[1].closingBalanceCents, forecast[1].openingBalanceCents);
  for (let i = 1; i < forecast.length; i++) {
    assert.equal(forecast[i].openingBalanceCents, forecast[i - 1].closingBalanceCents, `encadeamento mês ${forecast[i].month}`);
  }
});

test("Critério 4 – nenhum cálculo monetário usa float impreciso; centavos exatos em toda projeção", () => {
  const realized: ForecastRealizedTransaction[] = [
    { id: "r1", date: "2026-09-01", amount: "0.10", direction: "IN", type: "INCOME" },
    { id: "r2", date: "2026-09-01", amount: "0.20", direction: "OUT", type: "EXPENSE" },
    { id: "r3", date: "2026-09-01", amount: "0.305", direction: "IN", type: "INCOME" },
  ];
  const forecast = buildMonthlyForecast({ asOfDate: "2026-09-15", cutoffDate: "2026-09-30", openingBalanceCents: 0, realizedTransactions: realized });
  const sept = forecast[0];
  assert.equal(sept.income.realizedCents, 41); // 10 + 31 (0.305 -> 0.31)
  assert.equal(sept.expenses.realizedCents, 20);
  assert.equal(sept.cashSurplusCents, 41 - 20);
  assert.equal(sept.closingBalanceCents, 41 - 20);
  assert.equal(Number.isInteger(sept.cashSurplusCents), true);
  assert.equal(Number.isInteger(sept.income.totalCents), true);
  assert.equal(Number.isInteger(sept.expenses.totalCents), true);
});

test("Critério 5 – isTransfer, deletedAt e moeda fora de BRL nao alteram receita, despesa ou caixa", () => {
  const realized: ForecastRealizedTransaction[] = [
    { id: "t1", date: "2026-09-01", amount: "500.00", direction: "OUT", type: "TRANSFER", isTransfer: true },
    { id: "t2", date: "2026-09-01", amount: "500.00", direction: "IN", type: "INCOME", isTransfer: true },
    { id: "d1", date: "2026-09-01", amount: "500.00", direction: "IN", type: "INCOME", deletedAt: "2026-09-02T00:00:00Z" },
    { id: "c1", date: "2026-09-01", amount: "500.00", direction: "OUT", type: "EXPENSE", currency: "USD" },
    { id: "ok1", date: "2026-09-01", amount: "200.00", direction: "IN", type: "INCOME" },
    { id: "ok2", date: "2026-09-01", amount: "80.00", direction: "OUT", type: "EXPENSE" },
  ];
  const forecast = buildMonthlyForecast({ asOfDate: "2026-09-15", cutoffDate: "2026-09-30", openingBalanceCents: 0, realizedTransactions: realized });
  const sept = forecast[0];
  assert.equal(sept.income.totalCents, 20000);
  assert.equal(sept.expenses.totalCents, 8000);
  assert.equal(sept.cashSurplusCents, 12000);
  assert.equal(sept.sources.length, 2);
  assert.ok(sept.sources.every((s) => s.source === "REALIZED"));
  assert.ok(sept.sources.every((s) => s.cashImpactCents !== 0));
});

test("Critério 6 – investimento nao e despesa operacional; reduz cashSurplus e fechamento", () => {
  const realized: ForecastRealizedTransaction[] = [
    { id: "sal", date: "2026-09-01", amount: "1000.00", direction: "IN", type: "INCOME" },
    { id: "inv", date: "2026-09-02", amount: "250.00", direction: "OUT", type: "INVESTMENT", isInvestment: true },
    { id: "goal", date: "2026-09-03", amount: "100.00", direction: "OUT", type: "GOAL_CONTRIBUTION", isGoalContribution: true },
    { id: "bill", date: "2026-09-04", amount: "150.00", direction: "OUT", type: "EXPENSE" },
  ];
  const forecast = buildMonthlyForecast({ asOfDate: "2026-09-15", cutoffDate: "2026-09-30", openingBalanceCents: 0, realizedTransactions: realized });
  const sept = forecast[0];

  assert.equal(sept.income.totalCents, 100000);
  assert.equal(sept.expenses.totalCents, 15000); // apenas despesa operacional
  assert.equal(sept.resultCents, 100000 - 15000);

  // caixa: 1000 entrada - (250 investimento + 100 meta + 150 despesa) = 1000 - 500
  assert.equal(sept.cashSurplusCents, 100000 - 25000 - 10000 - 15000);
  assert.equal(sept.closingBalanceCents, 100000 - 25000 - 10000 - 15000);

  const investmentItem = sept.sources.find((s) => s.id === "inv");
  assert.ok(investmentItem);
  assert.equal(investmentItem.source, "REALIZED");
  assert.equal(investmentItem.cashImpactCents, -25000);
  assert.equal(investmentItem.direction, "OUT");
  // nao classificado como despesa operacional
  assert.equal(sept.expenses.totalCents, 15000);
});

test("Critério 7 – cada quantia tem origem sources unica; duplicidade por chave nao permitida", () => {
  const realized: ForecastRealizedTransaction[] = [
    { id: "dup", date: "2026-09-01", amount: "500.00", direction: "IN", type: "INCOME" },
    { id: "dup", date: "2026-09-01", amount: "500.00", direction: "IN", type: "INCOME" },
  ];
  const forecast = buildMonthlyForecast({ asOfDate: "2026-09-15", cutoffDate: "2026-09-30", openingBalanceCents: 0, realizedTransactions: realized });
  const sept = forecast[0];
  const ids = sept.sources.map((s) => s.id);
  assert.deepEqual(ids, ["dup"]);
  assert.equal(sept.income.realizedCents, 50000); // contado uma unica vez
});

test("Critério 7 – plano e realizado sem sobreposicao duplicam; id distinto permite soma", () => {
  const realized: ForecastRealizedTransaction[] = [
    { id: "r-real", date: "2026-09-10", amount: "300.00", direction: "IN", type: "INCOME" },
  ];
  const planned: ForecastPlannedItem[] = [
    { id: "p-plan", month: "2026-09", label: "extra", direction: "IN", amountCents: 20000, source: "PLANNED_INCOME", estimated: false, confidence: 1, bucket: "income" },
  ];
  const forecast = buildMonthlyForecast({ asOfDate: "2026-09-15", cutoffDate: "2026-09-30", openingBalanceCents: 0, realizedTransactions: realized, plannedItems: planned });
  const sept = forecast[0];
  assert.equal(sept.sources.length, 2);
  assert.equal(sept.income.realizedCents, 30000);
  assert.equal(sept.income.confirmedCents, 20000);
  assert.equal(sept.income.totalCents, 50000);
});

test("Critério 8 – mes corrente separa realizado ate o corte e previsao posterior", () => {
  const cutoff = "2026-09-15";
  const realized: ForecastRealizedTransaction[] = [
    { id: "before", date: "2026-09-10", amount: "300.00", direction: "IN", type: "INCOME" },
    { id: "after-cut", date: "2026-09-20", amount: "999.00", direction: "IN", type: "INCOME" }, // futuro em relacao ao corte
    { id: "past", date: "2026-08-28", amount: "100.00", direction: "OUT", type: "EXPENSE" },
  ];
  const forecast = buildMonthlyForecast({ asOfDate: "2026-09-15", cutoffDate: cutoff, openingBalanceCents: 0, realizedTransactions: realized });

  assert.equal(forecast[0].month, "2026-09");
  const sept = forecast[0];
  const before = sept.sources.find((s) => s.id === "before");
  const after = sept.sources.find((s) => s.id === "after-cut");
  assert.ok(before);
  assert.equal(before.source, "REALIZED");
  assert.equal(sept.income.realizedCents, 30000); // apenas before entra como realizado
  assert.equal(sept.income.confirmedCents, 0);
  assert.equal(sept.income.estimatedCents, 0);
  assert.equal(after, undefined); // transacao futura ao corte nao eh realizada neste motor
});

test("Critério 9 – vazio retorna seis meses zerados com encadeamento de saldo", () => {
  const forecast = buildMonthlyForecast({ asOfDate: "2026-09-15", cutoffDate: "2026-09-30", openingBalanceCents: 50000 });
  assert.equal(forecast.length, 6);
  assert.deepEqual(forecast.map((m) => m.month), ["2026-09", "2026-10", "2026-11", "2026-12", "2027-01", "2027-02"]);
  assert.equal(forecast[0].openingBalanceCents, 50000);
  assert.equal(forecast[0].closingBalanceCents, 50000);
  assert.equal(forecast[5].openingBalanceCents, 50000);
  assert.equal(forecast[5].closingBalanceCents, 50000);
  for (const month of forecast) {
    assert.equal(month.income.totalCents, 0);
    assert.equal(month.expenses.totalCents, 0);
    assert.equal(month.cashSurplusCents, 0);
    assert.equal(month.sources.length, 0);
  }
});

test("Critério 9 – virada do ano encadeia saldo entre 2026-12 e 2027-01", () => {
  const realized: ForecastRealizedTransaction[] = [
    { id: "dec", date: "2026-12-20", amount: "1000.00", direction: "IN", type: "INCOME" },
    { id: "dec-out", date: "2026-12-21", amount: "400.00", direction: "OUT", type: "EXPENSE" },
  ];
  const forecast = buildMonthlyForecast({ asOfDate: "2026-12-15", cutoffDate: "2026-12-31", openingBalanceCents: 100000, realizedTransactions: realized });
  assert.equal(forecast.map((m) => m.month).join(","), "2026-12,2027-01,2027-02,2027-03,2027-04,2027-05");
  const dec = forecast[0];
  assert.equal(dec.cashSurplusCents, 100000 - 40000);
  assert.equal(dec.closingBalanceCents, 100000 + 100000 - 40000);
  assert.equal(forecast[1].openingBalanceCents, dec.closingBalanceCents);
  assert.equal(forecast[1].closingBalanceCents, forecast[1].openingBalanceCents);
});

test("Critério 9 – transferencias sao excluidas de receita, despesa e caixa projetado", () => {
  const transferTx = { id: "t1", date: "2026-09-01", amount: "500.00", direction: "OUT", type: "TRANSFER", isTransfer: true } as ForecastRealizedTransaction;
  const forecast = buildMonthlyForecast({ asOfDate: "2026-09-15", cutoffDate: "2026-09-30", openingBalanceCents: 0, realizedTransactions: [transferTx] });
  const sept = forecast[0];
  assert.equal(sept.sources.length, 0);
  assert.equal(sept.income.totalCents, 0);
  assert.equal(sept.expenses.totalCents, 0);
  assert.equal(sept.cashSurplusCents, 0);
  assert.equal(sept.closingBalanceCents, 0);
});

test("Critério 9 – exclusao por deletedAt nao afeta caixa nem saldo", () => {
  const realized: ForecastRealizedTransaction[] = [
    { id: "alive", date: "2026-09-01", amount: "100.00", direction: "IN", type: "INCOME" },
    { id: "deleted", date: "2026-09-01", amount: "9999.00", direction: "IN", type: "INCOME", deletedAt: "2026-09-02T00:00:00Z" },
  ];
  const forecast = buildMonthlyForecast({ asOfDate: "2026-09-15", cutoffDate: "2026-09-30", openingBalanceCents: 0, realizedTransactions: realized });
  const sept = forecast[0];
  assert.equal(sept.sources.length, 1);
  assert.equal(sept.income.realizedCents, 10000);
  assert.equal(sept.cashSurplusCents, 10000);
});

test("Critério 5 – confianca ponderada: vazio = LOW, realizado-so = HIGH, planejado confirmado = HIGH", () => {
  const empty = buildMonthlyForecast({ asOfDate: "2026-09-15", cutoffDate: "2026-09-30", openingBalanceCents: 0 });
  assert.equal(empty[0].confidence, "LOW");

  const onlyRealized = buildMonthlyForecast({
    asOfDate: "2026-09-15",
    cutoffDate: "2026-09-30",
    openingBalanceCents: 0,
    realizedTransactions: [{ id: "r1", date: "2026-09-01", amount: "100.00", direction: "IN", type: "INCOME" }],
  });
  assert.equal(onlyRealized[0].confidence, "HIGH");

  const withPlanned = buildMonthlyForecast({
    asOfDate: "2026-09-15",
    cutoffDate: "2026-09-30",
    openingBalanceCents: 0,
    plannedItems: [{ id: "p1", month: "2026-09", label: "x", direction: "IN", amountCents: 10000, source: "PLANNED_INCOME", estimated: false, confidence: 1, bucket: "income" }],
  });
  assert.equal(withPlanned[0].confidence, "HIGH");
});

test("Critério 5 – monthConfidence exportado: ponderado por centavos positivos, HIGH quando confidence=1", () => {
  assert.equal(monthConfidence([]), "LOW");
  assert.equal(
    monthConfidence([{ id: "a", label: "a", amountCents: 1, direction: "IN", source: "REALIZED", confidence: 1, estimated: false, cashImpactCents: 1 }]),
    "HIGH"
  );
  assert.equal(
    monthConfidence([{ id: "a", label: "a", amountCents: 1, direction: "IN", source: "COMMITMENT", confidence: 1, estimated: false, cashImpactCents: 1 }]),
    "HIGH"
  );
});

test("Critério 6/8 – resgate entra como caixa mas nao como receita operacional", () => {
  const realized: ForecastRealizedTransaction[] = [
    { id: "inv-out", date: "2026-09-01", amount: "500.00", direction: "OUT", type: "INVESTMENT", isInvestment: true },
    { id: "inv-in", date: "2026-09-02", amount: "200.00", direction: "IN", type: "REDEMPTION" },
    { id: "refund", date: "2026-09-03", amount: "50.00", direction: "IN", type: "REFUND", isRefund: true },
  ];
  const forecast = buildMonthlyForecast({ asOfDate: "2026-09-15", cutoffDate: "2026-09-30", openingBalanceCents: 100000, realizedTransactions: realized });
  const sept = forecast[0];
  assert.equal(sept.income.totalCents, 0); // nenhum é receita operacional
  assert.equal(sept.expenses.totalCents, 0);
  assert.equal(sept.resultCents, 0);
  // caixa: -500 (investimento) +200 (resgate) +50 (reembolso) = -250
  assert.equal(sept.cashSurplusCents, -25000);
  assert.equal(sept.closingBalanceCents, 100000 - 25000);
  assert.equal(sept.sources.length, 3);
});

test("Critério 7 – item planejado fora do horizonte de 6 meses é ignorado", () => {
  const planned: ForecastPlannedItem[] = [
    { id: "far", month: "2030-01", label: "futuro", direction: "IN", amountCents: 99999, source: "PLANNED_INCOME", estimated: false, confidence: 1, bucket: "income" },
  ];
  const forecast = buildMonthlyForecast({ asOfDate: "2026-09-15", cutoffDate: "2026-09-30", openingBalanceCents: 0, plannedItems: planned });
  assert.equal(forecast.length, 6);
  assert.equal(forecast.some((m) => m.month === "2030-01"), false);
  assert.equal(forecast.every((m) => m.sources.length === 0), true);
});

test("Correcao 1 – financeDay normaliza ISO timestamp para o dia no fuso America/Sao_Paulo", () => {
  assert.equal(financeDay("2026-09-15"), "2026-09-15");
  assert.equal(financeDay("2026-09-15T10:00:00Z"), "2026-09-15"); // BRT 07h -> mesmo dia
  assert.equal(financeDay("2026-09-16T01:00:00Z"), "2026-09-15"); // BRT 22h (UTC-3, sem DST em set) -> mesmo dia
  assert.equal(financeDay("2026-09-16T03:00:00Z"), "2026-09-16"); // BRT 00h -> dia seguinte
});

test("Correcao 1 – corte inclusivo no mesmo dia normalizado pelo fuso; timestamp posterior ao corte e excluido", () => {
  const realized: ForecastRealizedTransaction[] = [
    { id: "same-day", date: "2026-09-15T10:00:00Z", amount: "100.00", direction: "IN", type: "INCOME" },
    { id: "brt-same-day", date: "2026-09-16T01:00:00Z", amount: "50.00", direction: "IN", type: "INCOME" },
    { id: "after-cut", date: "2026-09-16T03:00:00Z", amount: "999.00", direction: "IN", type: "INCOME" },
  ];
  const forecast = buildMonthlyForecast({ asOfDate: "2026-09-15", cutoffDate: "2026-09-15", openingBalanceCents: 0, realizedTransactions: realized });
  const sept = forecast[0];
  assert.deepEqual(sept.sources.map((s) => s.id).sort(), ["brt-same-day", "same-day"]);
  assert.equal(sept.income.realizedCents, 15000); // 100 + 50, after-cut nao realizado
});

test("Correcao 2 – transacoes com status outros de CONFIRMED sao excluidas; CONFIRMED e default incluidos", () => {
  const realized: ForecastRealizedTransaction[] = [
    { id: "ok", date: "2026-09-01", amount: "100.00", direction: "IN", type: "INCOME", status: "CONFIRMED" },
    { id: "default", date: "2026-09-01", amount: "25.00", direction: "IN", type: "INCOME" },
    { id: "pending", date: "2026-09-01", amount: "500.00", direction: "IN", type: "INCOME", status: "PENDING" },
    { id: "ignored", date: "2026-09-01", amount: "500.00", direction: "IN", type: "INCOME", status: "IGNORED" },
  ];
  const forecast = buildMonthlyForecast({ asOfDate: "2026-09-15", cutoffDate: "2026-09-30", openingBalanceCents: 0, realizedTransactions: realized });
  const sept = forecast[0];
  assert.equal(sept.sources.length, 2);
  assert.equal(sept.income.realizedCents, 12500);
});

test("Correcao 3 – compra de cartao despesa operacional contabilizada mas caixa inalterada (cashImpactCents override zero)", () => {
  const realized: ForecastRealizedTransaction[] = [
    { id: "salary", date: "2026-09-01", amount: "1000.00", direction: "IN", type: "INCOME" },
    { id: "card", date: "2026-09-02", amount: "150.00", direction: "OUT", type: "EXPENSE", cashImpactCents: 0 },
  ];
  const forecast = buildMonthlyForecast({ asOfDate: "2026-09-15", cutoffDate: "2026-09-30", openingBalanceCents: 0, realizedTransactions: realized });
  const sept = forecast[0];
  assert.equal(sept.income.realizedCents, 100000);
  assert.equal(sept.expenses.realizedCents, 15000); // despesa operacional realizada
  assert.equal(sept.expenses.totalCents, 15000);
  assert.equal(sept.resultCents, 100000 - 15000); // resultado operacional afeta a despesa
  assert.equal(sept.cashSurplusCents, 100000); // caixa: +1000 - 0 (cartao nao move caixa neste mes)
  assert.equal(sept.closingBalanceCents, 100000);
  const card = sept.sources.find((s) => s.id === "card");
  assert.equal(card?.cashImpactCents, 0);
  assert.equal(card?.direction, "OUT");
  const salary = sept.sources.find((s) => s.id === "salary");
  assert.equal(salary?.cashImpactCents, 100000);
});

test("Correcao 4 – openingBalanceCents inteiro seguro com sinal (negativo permitido); nao inteiro falha", () => {
  const negative = buildMonthlyForecast({ asOfDate: "2026-09-15", cutoffDate: "2026-09-30", openingBalanceCents: -50000 });
  assert.equal(negative[0].openingBalanceCents, -50000);
  assert.equal(negative[0].closingBalanceCents, -50000);
  assert.equal(negative[5].openingBalanceCents, -50000);
  assert.throws(() => buildMonthlyForecast({ asOfDate: "2026-09-15", cutoffDate: "2026-09-30", openingBalanceCents: 1.5 }), /faixa inteira segura/);
});

test("Correcao 5 – entradas validadas: amountCents negativo, confidence fora de [0,1] e mes invalido/contagem", () => {
  assert.throws(
    () =>
      buildMonthlyForecast({
        asOfDate: "2026-09-15",
        cutoffDate: "2026-09-30",
        openingBalanceCents: 0,
        plannedItems: [{ id: "p", month: "2026-09", label: "x", direction: "IN", amountCents: -10, source: "PLANNED_INCOME", estimated: false, confidence: 1, bucket: "income" }],
      }),
    /negativo/
  );
  assert.throws(
    () =>
      buildMonthlyForecast({
        asOfDate: "2026-09-15",
        cutoffDate: "2026-09-30",
        openingBalanceCents: 0,
        plannedItems: [{ id: "p", month: "2026-09", label: "x", direction: "IN", amountCents: 10, source: "PLANNED_INCOME", estimated: false, confidence: 1.5, bucket: "income" }],
      }),
    /entre 0 e 1/
  );
  assert.throws(
    () =>
      buildMonthlyForecast({
        asOfDate: "2026-09-15",
        cutoffDate: "2026-09-30",
        openingBalanceCents: 0,
        plannedItems: [{ id: "p", month: "2026-09", label: "x", direction: "IN", amountCents: 10, source: "PLANNED_INCOME", estimated: false, confidence: -0.1, bucket: "income" }],
      }),
    /entre 0 e 1/
  );
  assert.throws(() => nextYearMonths("2026-13", 6), /Mes invalido/);
  assert.throws(() => nextYearMonths("26-09", 6), /Formato de mes invalido/);
  assert.throws(() => nextYearMonths("2026-09", 0), /Contagem/);
  assert.throws(() => nextYearMonths("2026-09", -3), /Contagem/);
  assert.deepEqual(nextYearMonths("2026-09", 6).length, 6);
});

test("Correcao 6 – acumuladores usam soma segura: overflow de centavos falha antes de produzir inteiro inseguro", () => {
  const maxSafe = Number.MAX_SAFE_INTEGER; // 9007199254740991, inteiro seguro
  // abertura segura + entrada de 1 centavo -> fechamento seria MAX_SAFE+1 (inseguro)
  assert.throws(
    () =>
      buildMonthlyForecast({
        asOfDate: "2026-09-15",
        cutoffDate: "2026-09-30",
        openingBalanceCents: maxSafe,
        realizedTransactions: [{ id: "b", date: "2026-09-01", amount: "0.01", direction: "IN", type: "INCOME" }],
      }),
    /faixa inteira segura|excedeu/
  );
  // valores dentro da faixa segura produzem resultado exato
  const safe = buildMonthlyForecast({ asOfDate: "2026-09-15", cutoffDate: "2026-09-30", openingBalanceCents: 100000, plannedItems: [{ id: "p", month: "2026-09", label: "x", direction: "IN", amountCents: 50000, source: "PLANNED_INCOME", estimated: false, confidence: 1, bucket: "income" }] });
  assert.equal(safe[0].closingBalanceCents, 150000);
  assert.equal(safe[0].cashSurplusCents, 50000);
});

test("Critério 5 – confianca HIGH: mistura de realizado (1) e estimado (0.9) com peso dominante em realized", () => {
  const realized: ForecastRealizedTransaction[] = [
    { id: "r1", date: "2026-09-01", amount: "1000.00", direction: "IN", type: "INCOME" },
  ];
  const planned: ForecastPlannedItem[] = [
    { id: "p1", month: "2026-09", label: "extra", direction: "IN", amountCents: 10000, source: "HISTORICAL_ESTIMATE", estimated: true, confidence: 0.9, bucket: "income" },
  ];
  const forecast = buildMonthlyForecast({ asOfDate: "2026-09-15", cutoffDate: "2026-09-30", openingBalanceCents: 0, realizedTransactions: realized, plannedItems: planned });
  assert.equal(forecast[0].confidence, "HIGH");
});

test("Critério 5 – confianca MEDIUM: estimado com confidence 0.6 (peso dominante)", () => {
  const planned: ForecastPlannedItem[] = [
    { id: "p1", month: "2026-09", label: "inc", direction: "IN", amountCents: 100000, source: "HISTORICAL_ESTIMATE", estimated: true, confidence: 0.6, bucket: "income" },
  ];
  const forecast = buildMonthlyForecast({ asOfDate: "2026-09-15", cutoffDate: "2026-09-30", openingBalanceCents: 0, plannedItems: planned });
  assert.equal(forecast[0].confidence, "MEDIUM");
});

test("Critério 5 – valor de um centavo mantém a confiança fracionária sem arredondar os pesos", () => {
  assert.equal(
    monthConfidence([{ id: "one-cent", label: "x", amountCents: 1, direction: "IN", source: "HISTORICAL_ESTIMATE", confidence: 0.6, estimated: true, cashImpactCents: 1 }]),
    "MEDIUM",
  );
});

test("Critério 5 – confianca LOW: estimado com confidence 0.3", () => {
  const planned: ForecastPlannedItem[] = [
    { id: "p1", month: "2026-09", label: "inc", direction: "IN", amountCents: 100000, source: "HISTORICAL_ESTIMATE", estimated: true, confidence: 0.3, bucket: "income" },
  ];
  const forecast = buildMonthlyForecast({ asOfDate: "2026-09-15", cutoffDate: "2026-09-30", openingBalanceCents: 0, plannedItems: planned });
  assert.equal(forecast[0].confidence, "LOW");
});

test("Critério 5 – confianca LOW: todas fontes com amountCents zero não ponderam", () => {
  const planned: ForecastPlannedItem[] = [
    { id: "p1", month: "2026-09", label: "inc", direction: "IN", amountCents: 0, source: "HISTORICAL_ESTIMATE", estimated: true, confidence: 0.9, bucket: "income" },
  ];
  const forecast = buildMonthlyForecast({ asOfDate: "2026-09-15", cutoffDate: "2026-09-30", openingBalanceCents: 0, plannedItems: planned });
  assert.equal(forecast[0].confidence, "LOW");
});

test("Critério 5 – limiares sao constantes nomeadas exportadas", () => {
  assert.equal(CONFIDENCE_HIGH_THRESHOLD, 0.8);
  assert.equal(CONFIDENCE_MEDIUM_THRESHOLD, 0.5);
});

test("Critério 5 – fonte confirmada normaliza confidence para 1 independentemente de valor de origem", () => {
  const planned: ForecastPlannedItem[] = [
    { id: "p1", month: "2026-09", label: "sal", direction: "IN", amountCents: 50000, source: "PLANNED_INCOME", estimated: false, confidence: 0.3, bucket: "income" },
  ];
  const forecast = buildMonthlyForecast({ asOfDate: "2026-09-15", cutoffDate: "2026-09-30", openingBalanceCents: 0, plannedItems: planned });
  const source = forecast[0].sources[0];
  assert.equal(source.confidence, 1);
  assert.equal(forecast[0].confidence, "HIGH");
});

test("Critério 5 – fonte estimada preserva confidence de origem", () => {
  const planned: ForecastPlannedItem[] = [
    { id: "p1", month: "2026-09", label: "est", direction: "IN", amountCents: 50000, source: "HISTORICAL_ESTIMATE", estimated: true, confidence: 0.7, bucket: "income" },
  ];
  const forecast = buildMonthlyForecast({ asOfDate: "2026-09-15", cutoffDate: "2026-09-30", openingBalanceCents: 0, plannedItems: planned });
  const source = forecast[0].sources[0];
  assert.equal(source.confidence, 0.7);
  assert.equal(forecast[0].confidence, "MEDIUM");
});

test("Critério 4 – entrada IN com bucket expense e OUT com bucket income sao rejeitadas", () => {
  assert.throws(
    () =>
      buildMonthlyForecast({
        asOfDate: "2026-09-15",
        cutoffDate: "2026-09-30",
        openingBalanceCents: 0,
        plannedItems: [{ id: "bad1", month: "2026-09", label: "x", direction: "IN", amountCents: 10000, source: "PLANNED_INCOME", estimated: false, confidence: 1, bucket: "expense" }],
      }),
    /incoerente/
  );
  assert.throws(
    () =>
      buildMonthlyForecast({
        asOfDate: "2026-09-15",
        cutoffDate: "2026-09-30",
        openingBalanceCents: 0,
        plannedItems: [{ id: "bad2", month: "2026-09", label: "x", direction: "OUT", amountCents: 10000, source: "COMMITMENT", estimated: false, confidence: 1, bucket: "income" }],
      }),
    /incoerente/
  );
});

test("Critério 4 – entrada IN com bucket cash e OUT com bucket cash sao validas (fonte cash-only)", () => {
  const planned: ForecastPlannedItem[] = [
    { id: "cash-in", month: "2026-09", label: "deposito", direction: "IN", amountCents: 50000, source: "PLANNED_INCOME", estimated: false, confidence: 1, bucket: "cash" },
    { id: "cash-out", month: "2026-09", label: "saque", direction: "OUT", amountCents: 20000, source: "COMMITMENT", estimated: false, confidence: 1, bucket: "cash" },
  ];
  const forecast = buildMonthlyForecast({ asOfDate: "2026-09-15", cutoffDate: "2026-09-30", openingBalanceCents: 100000, plannedItems: planned });
  const sept = forecast[0];
  assert.equal(sept.income.totalCents, 0);
  assert.equal(sept.expenses.totalCents, 0);
  assert.equal(sept.cashSurplusCents, 50000 - 20000);
  assert.equal(sept.closingBalanceCents, 100000 + 50000 - 20000);
  assert.equal(sept.sources.length, 2);
  assert.ok(sept.sources.every((s) => s.cashImpactCents !== 0));
  assert.equal(sept.confidence, "HIGH");
});

test("Critério 7 – reembolso, investimento e resgate mantem semantica (nao entra em receita/despesa operacional)", () => {
  const realized: ForecastRealizedTransaction[] = [
    { id: "inv-out", date: "2026-09-01", amount: "500.00", direction: "OUT", type: "INVESTMENT", isInvestment: true },
    { id: "inv-in", date: "2026-09-02", amount: "200.00", direction: "IN", type: "REDEMPTION" },
    { id: "refund", date: "2026-09-03", amount: "50.00", direction: "IN", type: "REFUND", isRefund: true },
    { id: "goal", date: "2026-09-04", amount: "100.00", direction: "OUT", type: "GOAL_CONTRIBUTION", isGoalContribution: true },
  ];
  const forecast = buildMonthlyForecast({ asOfDate: "2026-09-15", cutoffDate: "2026-09-30", openingBalanceCents: 100000, realizedTransactions: realized });
  const sept = forecast[0];
  assert.equal(sept.income.totalCents, 0);
  assert.equal(sept.expenses.totalCents, 0);
  assert.equal(sept.resultCents, 0);
  assert.equal(sept.cashSurplusCents, -50000 + 20000 + 5000 - 10000);
  assert.equal(sept.closingBalanceCents, 100000 - 50000 + 20000 + 5000 - 10000);
  assert.equal(sept.sources.length, 4);
});
