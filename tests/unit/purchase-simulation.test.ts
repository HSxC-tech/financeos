import assert from "node:assert/strict";
import test from "node:test";
import { calculatePurchaseForecastScenarios, simulatePurchase, type PurchaseForecastSnapshot, type PurchaseSimulationInput } from "@/lib/application/planning/purchase-simulation";
import { buildMonthlyForecast, toCents, type ForecastPlannedItem } from "@/lib/application/planning/monthly-forecast-service";

const horizon6 = ["2026-09", "2026-10", "2026-11", "2026-12", "2027-01", "2027-02"];

test("Critério 1: divide R$ 1.000,00 em 3 parcelas → 33334, 33333, 33333 (soma 100000)", () => {
  const result = simulatePurchase({ totalAmount: "1000.00", installments: 3, firstMonth: "2026-09", horizonMonths: horizon6 });
  assert.equal(result.items.length, 3);
  assert.deepEqual(result.items.map((i) => i.amountCents), [33334, 33333, 33333]);
  assert.equal(result.items.reduce((s, i) => s + i.amountCents, 0), 100000);
  assert.equal(result.outOfHorizon, null);
});

test("Critério 1: pagamento à vista produz uma parcela", () => {
  const result = simulatePurchase({ totalAmount: "500.00", installments: 1, firstMonth: "2026-09", horizonMonths: horizon6 });
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].amountCents, 50000);
});

test("Critério 1: 60 parcelas é válido", () => {
  const result = simulatePurchase({ totalAmount: "600.00", installments: 60, firstMonth: "2026-09", horizonMonths: horizon6 });
  assert.equal(result.items.length, 6);
  assert.equal(result.outOfHorizon?.count, 54);
  assert.equal(result.outOfHorizon?.totalCents, 54000);
});

test("Critério 1: 61 parcelas é inválido", () => {
  assert.throws(
    () => simulatePurchase({ totalAmount: "100.00", installments: 61, firstMonth: "2026-09", horizonMonths: horizon6 }),
    /(1|60)/,
  );
});

test("Critério 2: primeira parcela em dezembro atravessa para janeiro", () => {
  const result = simulatePurchase({ totalAmount: "300.00", installments: 3, firstMonth: "2026-12", horizonMonths: horizon6 });
  assert.deepEqual(result.items.map((i) => i.month), ["2026-12", "2027-01", "2027-02"]);
});

test("Critério 2: entrada vazia é rejeitada", () => {
  assert.throws(() => simulatePurchase({ totalAmount: "", installments: 1, firstMonth: "2026-09", horizonMonths: horizon6 }));
});

test("Critério 2: valor zero é rejeitado", () => {
  assert.throws(() => simulatePurchase({ totalAmount: "0.00", installments: 1, firstMonth: "2026-09", horizonMonths: horizon6 }));
});

test("Critério 2: valor negativo é rejeitado", () => {
  assert.throws(() => simulatePurchase({ totalAmount: "-10.00", installments: 1, firstMonth: "2026-09", horizonMonths: horizon6 }));
});

test("Critério 2: quantidade fracionada é rejeitada", () => {
  assert.throws(() => simulatePurchase({ totalAmount: "100.00", installments: 2.5, firstMonth: "2026-09", horizonMonths: horizon6 }));
});

test("Critério 2: quantidade zero é rejeitada", () => {
  assert.throws(() => simulatePurchase({ totalAmount: "100.00", installments: 0, firstMonth: "2026-09", horizonMonths: horizon6 }));
});

test("Critério 2: quantidade negativa é rejeitada", () => {
  assert.throws(() => simulatePurchase({ totalAmount: "100.00", installments: -1, firstMonth: "2026-09", horizonMonths: horizon6 }));
});

test("Critério 2: mês fora do horizonte é rejeitado", () => {
  assert.throws(() => simulatePurchase({ totalAmount: "100.00", installments: 1, firstMonth: "2027-03", horizonMonths: horizon6 }));
});

test("Critério 2: horizonte incompleto (menos de 6 meses) é rejeitado", () => {
  assert.throws(() => simulatePurchase({ totalAmount: "100.00", installments: 1, firstMonth: "2026-09", horizonMonths: ["2026-09", "2026-10", "2026-11"] }));
});

test("Critério 2: meses de horizonte não consecutivos são rejeitados", () => {
  assert.throws(() => simulatePurchase({ totalAmount: "100.00", installments: 1, firstMonth: "2026-09", horizonMonths: ["2026-09", "2026-10", "2026-12", "2026-12", "2027-01", "2027-02"] }));
});

test("Critério 2: entrada não muta parâmetros", () => {
  const input: PurchaseSimulationInput = { totalAmount: "1000.00", installments: 3, firstMonth: "2026-09", horizonMonths: [...horizon6] };
  const horizonCopy = [...input.horizonMonths];
  const firstMonthCopy = input.firstMonth;
  const totalCopy = input.totalAmount;
  simulatePurchase(input);
  assert.deepEqual(input.horizonMonths, horizonCopy);
  assert.equal(input.firstMonth, firstMonthCopy);
  assert.equal(input.totalAmount, totalCopy);
});

test("Critério 3: parcelas além do horizonte reportam contagem e soma restantes", () => {
  const result = simulatePurchase({ totalAmount: "300.00", installments: 8, firstMonth: "2026-11", horizonMonths: horizon6 });
  assert.equal(result.items.length, 4);
  assert.equal(result.outOfHorizon?.count, 4);
  assert.equal(result.items.reduce((s, i) => s + i.amountCents, 0) + result.outOfHorizon!.totalCents, 30000);
});

test("Critério 3: todos os centavos são distribuídos (soma total = totalCents)", () => {
  const result = simulatePurchase({ totalAmount: "999.99", installments: 7, firstMonth: "2026-09", horizonMonths: horizon6 });
  const sumInHorizon = result.items.reduce((s, i) => s + i.amountCents, 0);
  const sumOutOfHorizon = result.outOfHorizon?.totalCents ?? 0;
  assert.equal(sumInHorizon + sumOutOfHorizon, toCents("999.99"));
});

test("Critério 3: itens de simulação usam source SIMULATION, bucket expense, direction OUT, estimated true", () => {
  const result = simulatePurchase({ totalAmount: "100.00", installments: 3, firstMonth: "2026-09", horizonMonths: horizon6 });
  for (const item of result.items) {
    assert.equal(item.source, "SIMULATION");
    assert.equal(item.direction, "OUT");
    assert.equal(item.bucket, "expense");
    assert.equal(item.estimated, true);
    assert.equal(item.confidence, 0);
  }
});

test("Critério 4: IDs determinísticos e estáveis", () => {
  const input = { totalAmount: "1000.00", installments: 3, firstMonth: "2026-09", horizonMonths: horizon6 };
  const r1 = simulatePurchase(input);
  const r2 = simulatePurchase(input);
  assert.deepEqual(r1.items.map((i) => i.id), r2.items.map((i) => i.id));
});

test("Critério 4: buildMonthlyForecast com itens de simulação reduz saldo do mês e subsequentes", () => {
  const baseItems: ForecastPlannedItem[] = [
    { id: "income", month: "2026-09", label: "Renda", direction: "IN", amountCents: 300000, source: "PLANNED_INCOME", estimated: false, confidence: 1, bucket: "income" },
  ];
  const simulation = simulatePurchase({ totalAmount: "1000.00", installments: 3, firstMonth: "2026-09", horizonMonths: horizon6 });
  const allItems = [...baseItems, ...simulation.items];
  const base = buildMonthlyForecast({ asOfDate: "2026-09-15", cutoffDate: "2026-09-15", openingBalanceCents: 200000, plannedItems: baseItems });
  const simulated = buildMonthlyForecast({ asOfDate: "2026-09-15", cutoffDate: "2026-09-15", openingBalanceCents: 200000, plannedItems: allItems });

  assert.equal(simulated[0].closingBalanceCents, base[0].closingBalanceCents - 33334);
  // Critério 4: cada parcela reduz o saldo do seu mês e todos os subsequentes.
  // Parcelas: 33334 (mês 0), 33333 (mês 1), 33333 (mês 2) — acumula carry-forward.
  assert.equal(simulated[1].closingBalanceCents, base[1].closingBalanceCents - 66667);
  assert.equal(simulated[2].closingBalanceCents, base[2].closingBalanceCents - 100000);
  assert.equal(simulated[3].closingBalanceCents, base[3].closingBalanceCents - 100000);
  assert.equal(simulated[4].closingBalanceCents, base[4].closingBalanceCents - 100000);
  assert.equal(simulated[5].closingBalanceCents, base[5].closingBalanceCents - 100000);
});

test("PROJ-010: compra é recalculada nos caminhos mínimo, base e máximo a partir da mesma fotografia", () => {
  const snapshot: PurchaseForecastSnapshot = {
    engineInput: { asOfDate: "2026-09-15", cutoffDate: "2026-09-15", openingBalanceCents: 200000, realizedTransactions: [] },
    horizonMonths: horizon6,
    accountsCount: 1,
    basePlannedItems: [{ id: "base", month: "2026-10", label: "Histórico mediano", direction: "OUT", amountCents: 12000, source: "HISTORICAL_ESTIMATE", estimated: true, confidence: 1, bucket: "expense" }],
    lowBalancePlannedItems: [{ id: "low", month: "2026-10", label: "Histórico maior", direction: "OUT", amountCents: 15000, source: "HISTORICAL_ESTIMATE", estimated: true, confidence: 1, bucket: "expense" }],
    highBalancePlannedItems: [{ id: "high", month: "2026-10", label: "Histórico menor", direction: "OUT", amountCents: 10000, source: "HISTORICAL_ESTIMATE", estimated: true, confidence: 1, bucket: "expense" }],
    rangeAvailable: true,
  };
  const before = structuredClone(snapshot);
  const result = calculatePurchaseForecastScenarios(snapshot, { totalAmount: "300.00", installments: 3, firstMonth: "2026-10" });

  assert.equal(result.simulatedMonths[1].closingBalanceCents, 200000 - 12000 - 10000);
  assert.equal(result.simulatedLowBalanceMonths?.[1].closingBalanceCents, 200000 - 15000 - 10000);
  assert.equal(result.simulatedHighBalanceMonths?.[1].closingBalanceCents, 200000 - 10000 - 10000);
  assert.equal(result.simulatedMonths[2].closingBalanceCents, result.simulatedMonths[1].closingBalanceCents - 10000);
  assert.deepEqual(snapshot, before);
});

test("PROJ-010: sem conta ativa rejeita simulação de saldo", () => {
  const snapshot: PurchaseForecastSnapshot = {
    engineInput: { asOfDate: "2026-09-15", cutoffDate: "2026-09-15", openingBalanceCents: 0, realizedTransactions: [] },
    horizonMonths: horizon6,
    accountsCount: 0,
    basePlannedItems: [],
    lowBalancePlannedItems: [],
    highBalancePlannedItems: [],
    rangeAvailable: false,
  };
  assert.throws(
    () => calculatePurchaseForecastScenarios(snapshot, { totalAmount: "100.00", installments: 1, firstMonth: horizon6[0] }),
    /não há saldo de conta disponível/i,
  );
});

