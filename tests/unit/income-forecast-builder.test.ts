import assert from "node:assert/strict";
import test from "node:test";
import {
  buildIncomeForecast,
  type IncomeCommitmentInput,
  type IncomeHistoryTransaction,
  type IncomeProfileInput,
} from "@/lib/application/planning/income-forecast-builder";

const base = {
  asOfDate: "2026-09-15",
  cutoffDate: "2026-09-15",
  profiles: [] as IncomeProfileInput[],
  commitments: [] as IncomeCommitmentInput[],
  transactions: [] as IncomeHistoryTransaction[],
};

test("perfil manual respeita início/fim, desconta o realizado do mês corrente e atravessa ano", () => {
  const items = buildIncomeForecast({
    ...base,
    asOfDate: "2026-12-15",
    cutoffDate: "2026-12-15",
    profiles: [{ id: "manual-1", startsAt: "2026-11-12", endsAt: "2027-01-05", manualAmount: "3000.00", sourceCategoryId: null }],
    transactions: [{ id: "realized", date: "2026-12-10", amount: "1200.00", categoryId: null, direction: "IN", type: "INCOME" }],
  });

  assert.deepEqual(items.map((entry) => [entry.month, entry.amountCents]), [
    ["2026-12", 180000],
    ["2027-01", 300000],
  ]);
  assert.ok(items.every((entry) => entry.source === "PLANNED_INCOME" && !entry.estimated));
});

test("perfil manual não projeta antes do início nem depois do fim", () => {
  const items = buildIncomeForecast({
    ...base,
    profiles: [{ id: "manual", startsAt: "2026-11-30", endsAt: "2026-12-01", manualAmount: "2000", sourceCategoryId: null }],
  });
  assert.deepEqual(items.map((entry) => entry.month), ["2026-11", "2026-12"]);
});

test("compromisso semanal confirmado respeita corte e endDate inclusivo", () => {
  const items = buildIncomeForecast({
    ...base,
    commitments: [
      { id: "weekly", name: "Freela", direction: "IN", amount: "250", cadence: "WEEKLY", nextDate: "2026-09-16", endDate: "2026-10-01", categoryId: null, status: "CONFIRMED" },
      { id: "candidate", name: "Talvez", direction: "IN", amount: "900", cadence: "WEEKLY", nextDate: "2026-09-16", endDate: null, categoryId: null, status: "CANDIDATE" },
    ],
  });
  assert.deepEqual(items.map((entry) => entry.id), [
    "income-commitment:weekly:2026-09-16",
    "income-commitment:weekly:2026-09-23",
    "income-commitment:weekly:2026-09-30",
  ]);
});

test("compromisso mensal ancora o dia, ajusta meses curtos e respeita endDate", () => {
  const items = buildIncomeForecast({
    ...base,
    commitments: [{ id: "monthly", name: "Comissão", direction: "IN", amount: "1000", cadence: "MONTHLY", nextDate: "2026-10-31", endDate: "2026-12-30", categoryId: null, status: "CONFIRMED" }],
  });
  assert.deepEqual(items.map((entry) => [entry.month, entry.id]), [
    ["2026-10", "income-commitment:monthly:2026-10-31"],
    ["2026-11", "income-commitment:monthly:2026-11-30"],
  ]);
});

test("histórico usa mediana dos três meses completos, desconta realizado no mês e não olha mês atual/futuro", () => {
  const transactions: IncomeHistoryTransaction[] = [
    { id: "jun", date: "2026-06-10", amount: "2800", categoryId: "salary", direction: "IN", type: "INCOME" },
    { id: "jul", date: "2026-07-10", amount: "3100", categoryId: "salary", direction: "IN", type: "INCOME" },
    { id: "aug", date: "2026-08-10", amount: "3000", categoryId: "salary", direction: "IN", type: "INCOME" },
    { id: "current-realized", date: "2026-09-10", amount: "500", categoryId: "salary", direction: "IN", type: "INCOME" },
    { id: "future", date: "2026-10-02", amount: "99999", categoryId: "salary", direction: "IN", type: "INCOME" },
  ];
  const items = buildIncomeForecast({
    ...base,
    profiles: [{ id: "category-profile", startsAt: "2026-01-01", endsAt: null, manualAmount: null, sourceCategoryId: "salary" }],
    historyMonthsAvailable: ["2026-06", "2026-07", "2026-08"],
    transactions,
  });
  assert.deepEqual(items.slice(0, 2).map((entry) => [entry.month, entry.amountCents]), [
    ["2026-09", 250000],
    ["2026-10", 300000],
  ]);
  assert.equal(items[0].estimated, true);
  assert.equal(items[0].confidence, 1);
});

test("histórico usa janela disponível de 1 ou 2 meses e conta mês vazio como zero", () => {
  const profile = [{ id: "profile", startsAt: "2026-01-01", endsAt: null, manualAmount: null, sourceCategoryId: "salary" }];
  const oneMonth = buildIncomeForecast({
    ...base,
    profiles: profile,
    historyMonthsAvailable: ["2026-08"],
    transactions: [{ id: "aug", date: "2026-08-05", amount: "500", categoryId: "salary", direction: "IN", type: "INCOME" }],
  });
  assert.equal(oneMonth[0].amountCents, 50000);
  assert.equal(oneMonth[0].confidence, 0.25);

  const twoMonths = buildIncomeForecast({
    ...base,
    profiles: profile,
    historyMonthsAvailable: ["2026-07", "2026-08"],
    transactions: [
      { id: "jul", date: "2026-07-05", amount: "400", categoryId: "salary", direction: "IN", type: "INCOME" },
      { id: "aug", date: "2026-08-05", amount: "600", categoryId: "salary", direction: "IN", type: "INCOME" },
    ],
  });
  assert.equal(twoMonths[0].amountCents, 50000);
  assert.equal(twoMonths[0].confidence, 0.5);

  const zeroMonth = buildIncomeForecast({
    ...base,
    profiles: profile,
    historyMonthsAvailable: ["2026-06", "2026-07", "2026-08"],
    transactions: [
      { id: "jun", date: "2026-06-05", amount: "420", categoryId: "salary", direction: "IN", type: "INCOME" },
      { id: "aug", date: "2026-08-05", amount: "470", categoryId: "salary", direction: "IN", type: "INCOME" },
    ],
  });
  assert.equal(zeroMonth[0].amountCents, 42000); // mediana([420, 0, 470])
});

test("não inventa receita quando não há histórico elegível e remove fontes inválidas", () => {
  const profile = [{ id: "profile", startsAt: "2026-01-01", endsAt: null, manualAmount: null, sourceCategoryId: "salary" }];
  const items = buildIncomeForecast({
    ...base,
    profiles: profile,
    transactions: [
      { id: "expense", date: "2026-08-01", amount: "999", categoryId: "salary", direction: "OUT", type: "EXPENSE" },
      { id: "transfer", date: "2026-08-02", amount: "999", categoryId: "salary", direction: "IN", type: "INCOME", isTransfer: true },
      { id: "refund", date: "2026-08-03", amount: "999", categoryId: "salary", direction: "IN", type: "INCOME", isRefund: true },
      { id: "deleted", date: "2026-08-04", amount: "999", categoryId: "salary", direction: "IN", type: "INCOME", deletedAt: "2026-08-05" },
      { id: "usd", date: "2026-08-05", amount: "999", categoryId: "salary", direction: "IN", type: "INCOME", currency: "USD" },
      { id: "pending", date: "2026-08-06", amount: "999", categoryId: "salary", direction: "IN", type: "INCOME", status: "PENDING" },
    ],
  });
  assert.deepEqual(items, []);
});

test("compromisso confirmado equivalente suprime estimativa histórica, mas mantém a fonte confirmada", () => {
  const items = buildIncomeForecast({
    ...base,
    profiles: [{ id: "category-profile", startsAt: "2026-01-01", endsAt: null, manualAmount: null, sourceCategoryId: "salary" }],
    commitments: [{ id: "salary-commit", name: "Salário", direction: "IN", amount: "3000", cadence: "MONTHLY", nextDate: "2026-10-01", endDate: null, categoryId: "salary", status: "CONFIRMED" }],
    historyMonthsAvailable: ["2026-06", "2026-07", "2026-08"],
    transactions: [
      { id: "jun", date: "2026-06-01", amount: "2800", categoryId: "salary", direction: "IN", type: "INCOME" },
      { id: "jul", date: "2026-07-01", amount: "3100", categoryId: "salary", direction: "IN", type: "INCOME" },
      { id: "aug", date: "2026-08-01", amount: "3000", categoryId: "salary", direction: "IN", type: "INCOME" },
    ],
  });
  const october = items.filter((entry) => entry.month === "2026-10");
  assert.equal(october.length, 1);
  assert.equal(october[0].source, "COMMITMENT");
  assert.equal(october[0].amountCents, 300000);
});

test("perfil manual correspondente não duplica compromisso de mesmo valor no mesmo mês", () => {
  const items = buildIncomeForecast({
    ...base,
    profiles: [{ id: "manual", startsAt: "2026-01-01", endsAt: null, manualAmount: "3000", sourceCategoryId: null }],
    commitments: [{ id: "manual-salary", name: "Salário", direction: "IN", amount: "3000", cadence: "MONTHLY", nextDate: "2026-10-01", endDate: null, categoryId: null, status: "CONFIRMED" }],
  });
  assert.equal(items.filter((entry) => entry.month === "2026-10").length, 1);
  assert.equal(items.find((entry) => entry.month === "2026-10")?.source, "PLANNED_INCOME");
});

test("IDs de ocorrência de compromisso são estáveis e únicos por mês/data", () => {
  const items = buildIncomeForecast({
    ...base,
    commitments: [{ id: "weekly", name: "Freela", direction: "IN", amount: "100", cadence: "WEEKLY", nextDate: "2026-09-16", endDate: "2026-10-10", categoryId: null, status: "CONFIRMED" }],
  });
  assert.equal(new Set(items.map((entry) => entry.id)).size, items.length);
  assert.ok(items.every((entry) => entry.id.startsWith("income-commitment:weekly:")));
});
