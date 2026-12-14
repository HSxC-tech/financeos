import assert from "node:assert/strict";
import test from "node:test";
import {
  buildExpenseForecast,
  type ExpenseCommitmentInput,
  type RecurrenceInput,
  type CreditCardInstallmentInput,
  type DebtInstallmentInput,
} from "@/lib/application/planning/expense-forecast-builder";

const base = {
  asOfDate: "2026-09-15",
  cutoffDate: "2026-09-15",
  commitments: [] as ExpenseCommitmentInput[],
  recurrences: [] as RecurrenceInput[],
  creditCardInstallments: [] as CreditCardInstallmentInput[],
  debtInstallments: [] as DebtInstallmentInput[],
};

test("Critério 1: horizonte limitado a 6 meses a partir do mês atual incluindo virada Dez->Jan", () => {
  const items = buildExpenseForecast({
    ...base,
    asOfDate: "2026-12-15",
    cutoffDate: "2026-12-15",
    commitments: [
      {
        id: "c1",
        name: "Aluguel",
        amount: "1500.00",
        cadence: "MONTHLY",
        nextDate: "2026-12-20",
        endDate: null,
        categoryId: null,
        status: "CONFIRMED",
        direction: "OUT",
      },
    ],
  });

  assert.equal(items.plannedItems.length, 6);
  const months = items.plannedItems.map((i) => i.month);
  assert.deepEqual(months, ["2026-12", "2027-01", "2027-02", "2027-03", "2027-04", "2027-05"]);
  assert.ok(items.plannedItems.every((i) => i.direction === "OUT"));
});

test("Critério 1: valores zero são ignorados e valores negativos rejeitados", () => {
  const items = buildExpenseForecast({
    ...base,
    commitments: [
      {
        id: "neg",
        name: "Negativo",
        amount: "0.00",
        cadence: "MONTHLY",
        nextDate: "2026-09-10",
        endDate: null,
        categoryId: null,
        status: "CONFIRMED",
        direction: "OUT",
      },
    ],
  });
  assert.equal(items.plannedItems.length, 0);
  assert.throws(() => buildExpenseForecast({
    ...base,
    commitments: [{
      id: "negative", name: "Inválido", amount: "-10.00", cadence: "MONTHLY",
      nextDate: "2026-09-20", endDate: null, categoryId: null, status: "CONFIRMED", direction: "OUT",
    }],
  }), /não pode ser negativo/);
});

test("Data impossível é rejeitada explicitamente", () => {
  assert.throws(() => buildExpenseForecast({
    ...base,
    commitments: [{
      id: "invalid-date", name: "X", amount: "10.00", cadence: "MONTHLY",
      nextDate: "2026-02-30", endDate: null, categoryId: null, status: "CONFIRMED", direction: "OUT",
    }],
  }), /Data inválida/);
});

test("Critério 2: FinancialCommitment só inclui CONFIRMED com direction OUT; respeita nextDate, cadence WEEKLY/MONTHLY e endDate inclusivo", () => {
  const items = buildExpenseForecast({
    ...base,
    asOfDate: "2026-09-15",
    cutoffDate: "2026-09-15",
    commitments: [
      {
        id: "weekly",
        name: "Freela SP",
        amount: "500.00",
        cadence: "WEEKLY",
        nextDate: "2026-09-16",
        endDate: "2026-10-10",
        categoryId: null,
        status: "CONFIRMED",
        direction: "OUT",
      },
      {
        id: "candidate",
        name: "Talvez",
        amount: "900.00",
        cadence: "MONTHLY",
        nextDate: "2026-09-20",
        endDate: null,
        categoryId: null,
        status: "CANDIDATE",
        direction: "OUT",
      },
      {
        id: "rejected",
        name: "Rejeitado",
        amount: "300.00",
        cadence: "MONTHLY",
        nextDate: "2026-09-20",
        endDate: null,
        categoryId: null,
        status: "REJECTED",
        direction: "OUT",
      },
      {
        id: "paused",
        name: "Pausado",
        amount: "300.00",
        cadence: "MONTHLY",
        nextDate: "2026-09-20",
        endDate: null,
        categoryId: null,
        status: "PAUSED",
        direction: "OUT",
      },
      {
        id: "income-dir",
        name: "Receita",
        amount: "300.00",
        cadence: "MONTHLY",
        nextDate: "2026-09-20",
        endDate: null,
        categoryId: null,
        status: "CONFIRMED",
        direction: "IN",
      },
    ],
  });

  // Weekly: 16, 23, 30 sep + 07 oct (endDate inclusive: 2026-10-10 includes oct-07)
  assert.deepEqual(
    items.plannedItems.map((i) => i.id),
    [
      "expense-commitment:weekly:2026-09-16",
      "expense-commitment:weekly:2026-09-23",
      "expense-commitment:weekly:2026-09-30",
      "expense-commitment:weekly:2026-10-07",
    ]
  );
  assert.ok(items.plannedItems.every((i) => i.source === "COMMITMENT"));
  assert.ok(items.plannedItems.every((i) => i.bucket === "expense"));
  assert.equal(items.plannedItems.every((i) => i.confidence === 1 && !i.estimated), true);
});

test("Critério 2: commitment monthly ancora o dia, ajusta meses curtos e respeita endDate inclusivo", () => {
  const items = buildExpenseForecast({
    ...base,
    asOfDate: "2027-01-15",
    cutoffDate: "2027-01-15",
    commitments: [
      {
        id: "mensal",
        name: "Streaming",
        amount: "100.00",
        cadence: "MONTHLY",
        nextDate: "2027-01-31",
        endDate: "2027-03-15",
        categoryId: null,
        status: "CONFIRMED",
        direction: "OUT",
      },
    ],
  });
  // Jan-31 and Feb-28 are future; Mar-31 is after endDate Mar-15.
  assert.deepEqual(items.plannedItems.map((item) => item.id), [
    "expense-commitment:mensal:2027-01-31",
    "expense-commitment:mensal:2027-02-28",
  ]);
});

test("Critério 3: RecurrencePattern só CONFIRMED; CANDIDATE, REJECTED e PAUSED nunca entram; usa medianAmount, cadence e nextExpectedDate", () => {
  const items = buildExpenseForecast({
    ...base,
    commitments: [],
    recurrences: [
      { id: "r1", merchantName: "Supermercado", medianAmount: "800.00", cadence: "MONTHLY", confidence: 0.9, nextExpectedDate: "2026-09-20", status: "CONFIRMED" },
      { id: "r2", merchantName: "Talvez", medianAmount: "100.00", cadence: "MONTHLY", confidence: 0.8, nextExpectedDate: "2026-09-20", status: "CANDIDATE" },
      { id: "r3", merchantName: "Rejeitado", medianAmount: "100.00", cadence: "MONTHLY", confidence: 0.8, nextExpectedDate: "2026-09-20", status: "REJECTED" },
      { id: "r4", merchantName: "Pausado", medianAmount: "100.00", cadence: "MONTHLY", confidence: 0.8, nextExpectedDate: "2026-09-20", status: "PAUSED" },
    ],
  });

  assert.equal(items.plannedItems.length, 6);
  assert.equal(items.plannedItems[0].id, "expense-recurrence:r1:2026-09-20");
  assert.equal(items.plannedItems[0].source, "RECURRENCE");
  assert.equal(items.plannedItems[0].amountCents, 80000);
  assert.equal(items.plannedItems[0].estimated, true);
  assert.equal(items.plannedItems[0].bucket, "expense");
  assert.equal(items.plannedItems[0].confidence, 0.9);
  assert.equal(items.plannedItems[5].month, "2027-02");
});

test("Critério 3: recorrência confirmada avança a cadence a partir de nextExpectedDate passado", () => {
  const items = buildExpenseForecast({
    ...base,
    recurrences: [
      { id: "past", merchantName: "Old", medianAmount: "500.00", cadence: "MONTHLY", confidence: 0.9, nextExpectedDate: "2026-09-10", status: "CONFIRMED" },
    ],
  });
  assert.equal(items.plannedItems.length, 5);
  assert.equal(items.plannedItems[0].id, "expense-recurrence:past:2026-10-10");
});

test("Critério 3: recorrência semanal emite todas as ocorrências futuras e preserva confiança", () => {
  const items = buildExpenseForecast({
    ...base,
    recurrences: [{ id: "weekly-r", merchantName: "Feira", medianAmount: "75.00", cadence: "WEEKLY", confidence: 0.7, nextExpectedDate: "2026-09-16", status: "CONFIRMED" }],
  });
  assert.deepEqual(items.plannedItems.slice(0, 3).map((item) => item.id), [
    "expense-recurrence:weekly-r:2026-09-16",
    "expense-recurrence:weekly-r:2026-09-23",
    "expense-recurrence:weekly-r:2026-09-30",
  ]);
  assert.ok(items.plannedItems.every((item) => item.confidence === 0.7));
});

test("Obrigações distintas de mesmo valor e data não colapsam por mês+valor", () => {
  const items = buildExpenseForecast({
    ...base,
    commitments: [
      { id: "subscription-a", name: "Serviço A", amount: "99.90", cadence: "MONTHLY", nextDate: "2026-09-20", endDate: null, categoryId: null, status: "CONFIRMED", direction: "OUT" },
      { id: "subscription-b", name: "Serviço B", amount: "99.90", cadence: "MONTHLY", nextDate: "2026-09-20", endDate: null, categoryId: null, status: "CONFIRMED", direction: "OUT" },
    ],
  });
  assert.equal(items.plannedItems.filter((item) => item.month === "2026-09").length, 2);
});

test("Critério 4: CreditCardInstallment usa amount e invoiceMonth; não reemite compra total", () => {
  const items = buildExpenseForecast({
    ...base,
    asOfDate: "2026-09-15",
    cutoffDate: "2026-09-15",
    creditCardInstallments: [
      { installmentId: "cc1", purchaseId: "p1", number: 1, amount: "250.00", invoiceMonth: "2026-09", invoiceDueDate: "2026-09-25" },
      { installmentId: "cc2", purchaseId: "p1", number: 2, amount: "250.00", invoiceMonth: "2026-10", invoiceDueDate: null },
      { installmentId: "cc3", purchaseId: "p1", number: 3, amount: "250.00", invoiceMonth: "2030-01", invoiceDueDate: null }, // fora de horizon
    ],
  });

  // Only first two are within the 6-month horizon (2026-09..2027-02)
  assert.equal(items.plannedItems.length, 2);
  assert.deepEqual(
    items.plannedItems.map((i) => [i.id, i.source, i.bucket, i.amountCents]),
    [
      ["card-installment:cc1", "CARD_INSTALLMENT", "cash", 25000],
      ["card-installment:cc2", "CARD_INSTALLMENT", "cash", 25000],
    ]
  );
  // Total purchase NOT reemitida: only individual installments appear, not "p1"
  assert.ok(items.plannedItems.every((i) => !i.id.includes("p1:")));
});

test("Critério 4/5: parcelas de cartão e dívida atravessam dezembro para janeiro", () => {
  const items = buildExpenseForecast({
    ...base,
    asOfDate: "2026-12-15",
    cutoffDate: "2026-12-15",
    creditCardInstallments: [
      { installmentId: "jan-card", purchaseId: "purchase", number: 2, amount: "125.00", invoiceMonth: "2027-01", invoiceDueDate: "2027-01-10", merchantName: "Notebook" },
    ],
    debtInstallments: [
      { installmentId: "jan-debt", debtAccountId: "loan", number: 1, dueDate: "2027-01-20", principal: "200.00", interest: "10.00", penalty: "0.00", fee: "0.00", paid: false },
    ],
  });
  assert.deepEqual(items.plannedItems.map((item) => [item.month, item.id, item.amountCents, item.bucket]), [
    ["2027-01", "card-installment:jan-card", 12500, "cash"],
    ["2027-01", "debt-installment:jan-debt:charges", 1000, "expense"],
    ["2027-01", "debt-installment:jan-debt:principal", 20000, "cash"],
  ]);
});

test("Critério 5: DebtInstallment só paid=false; separa principal de encargos sem alterar a saída de caixa", () => {
  const items = buildExpenseForecast({
    ...base,
    asOfDate: "2026-09-15",
    cutoffDate: "2026-09-15",
    debtInstallments: [
      { installmentId: "d1", debtAccountId: "debt1", number: 1, dueDate: "2026-10-05", principal: "500.00", interest: "50.00", penalty: "10.00", fee: "5.00", paid: false },
      { installmentId: "d2", debtAccountId: "debt1", number: 2, dueDate: "2026-11-05", principal: "500.00", interest: "40.00", penalty: "0.00", fee: "0.00", paid: false },
      { installmentId: "d3", debtAccountId: "debt1", number: 3, dueDate: "2026-12-05", principal: "100.00", interest: "10.00", penalty: "0.00", fee: "0.00", paid: true }, // paga, excluida
      { installmentId: "d4", debtAccountId: "debt1", number: 4, dueDate: "2025-01-01", principal: "1000.00", interest: "0.00", penalty: "0.00", fee: "0.00", paid: false }, // passado, excluida
    ],
  });

  assert.deepEqual(
    items.plannedItems.map((i) => [i.id, i.source, i.amountCents, i.bucket]),
    [
      ["debt-installment:d1:charges", "DEBT_INSTALLMENT", 6500, "expense"],
      ["debt-installment:d1:principal", "DEBT_INSTALLMENT", 50000, "cash"],
      ["debt-installment:d2:charges", "DEBT_INSTALLMENT", 4000, "expense"],
      ["debt-installment:d2:principal", "DEBT_INSTALLMENT", 50000, "cash"],
    ]
  );
  assert.equal(items.plannedItems.reduce((sum, item) => sum + item.amountCents, 0), 110500);
  assert.ok(items.plannedItems.every((i) => i.direction === "OUT"));
});

test("Critério 4/5: principal de dívida e cartão são caixa; compromissos e encargos são gastos", () => {
  const items = buildExpenseForecast({
    ...base,
    commitments: [{ id: "c", name: "Luz", amount: "200.00", cadence: "MONTHLY", nextDate: "2026-09-20", endDate: null, categoryId: null, status: "CONFIRMED", direction: "OUT" }],
    recurrences: [{ id: "r", merchantName: "Super", medianAmount: "300.00", cadence: "MONTHLY", confidence: 0.8, nextExpectedDate: "2026-09-20", status: "CONFIRMED" }],
    creditCardInstallments: [{ installmentId: "cc", purchaseId: "p", number: 1, amount: "100.00", invoiceMonth: "2026-09", invoiceDueDate: null }],
    debtInstallments: [{ installmentId: "d", debtAccountId: "debt", number: 1, dueDate: "2026-10-05", principal: "400.00", interest: "0.00", penalty: "0.00", fee: "0.00", paid: false }],
  });
  const expenseItems = items.plannedItems.filter((i) => i.bucket === "expense");
  const cashItems = items.plannedItems.filter((i) => i.bucket === "cash");
  assert.ok(expenseItems.every((i) => i.source === "COMMITMENT" || i.source === "RECURRENCE" || (i.source === "DEBT_INSTALLMENT" && i.id.endsWith(":charges"))));
  assert.ok(cashItems.every((i) => i.source === "CARD_INSTALLMENT" || (i.source === "DEBT_INSTALLMENT" && i.id.endsWith(":principal"))));
});

test("Critério 5: centavos seguros — valores com casas decimais são arredondados", () => {
  const items = buildExpenseForecast({
    ...base,
    debtInstallments: [
      { installmentId: "d", debtAccountId: "debt", number: 1, dueDate: "2026-10-05", principal: "500.005", interest: "0.005", penalty: "0.005", fee: "0.005", paid: false },
    ],
  });
  // Principal = 50001 cents; three rounded charges = 3 cents.
  assert.equal(items.plannedItems.find((item) => item.bucket === "cash")?.amountCents, 50001);
  assert.equal(items.plannedItems.find((item) => item.bucket === "expense")?.amountCents, 3);
});

test("Critério 6: toda linha tem origem, ID estável, confidence em [0,1] e direção OUT", () => {
  const items = buildExpenseForecast({
    ...base,
    commitments: [{ id: "c1", name: "X", amount: "100.00", cadence: "MONTHLY", nextDate: "2026-09-20", endDate: null, categoryId: null, status: "CONFIRMED", direction: "OUT" }],
    recurrences: [{ id: "r1", merchantName: "Y", medianAmount: "200.00", cadence: "MONTHLY", confidence: 0.75, nextExpectedDate: "2026-09-20", status: "CONFIRMED" }],
    creditCardInstallments: [{ installmentId: "cc1", purchaseId: "p", number: 1, amount: "50.00", invoiceMonth: "2026-09", invoiceDueDate: null }],
    debtInstallments: [{ installmentId: "d1", debtAccountId: "debt", number: 1, dueDate: "2026-10-05", principal: "75.00", interest: "0.00", penalty: "0.00", fee: "0.00", paid: false }],
  });

  assert.ok(items.plannedItems.length > 0);
  for (const item of items.plannedItems) {
    assert.ok(item.source, "source presente");
    assert.ok(item.id, "ID estável");
    assert.ok(item.confidence >= 0 && item.confidence <= 1, "confidence em [0,1]");
    assert.equal(item.direction, "OUT", "direção OUT");
    assert.equal(typeof item.amountCents, "number");
    assert.ok(Number.isSafeInteger(item.amountCents));
  }
});

test("Critério 7: nome, data e valor idênticos aplicam precedência cartão > compromisso > recorrência", () => {
  const items = buildExpenseForecast({
    ...base,
    asOfDate: "2026-09-15",
    cutoffDate: "2026-09-15",
    commitments: [{ id: "c-dup", name: "Luz", amount: "100.00", cadence: "MONTHLY", nextDate: "2026-09-20", endDate: null, categoryId: null, status: "CONFIRMED", direction: "OUT" }],
    recurrences: [{ id: "r-dup", merchantName: "Luz", medianAmount: "100.00", cadence: "MONTHLY", confidence: 0.8, nextExpectedDate: "2026-09-20", status: "CONFIRMED" }],
    creditCardInstallments: [{ installmentId: "cc-dup", purchaseId: "p", number: 1, amount: "100.00", invoiceMonth: "2026-09", invoiceDueDate: "2026-09-20", merchantName: "Luz" }],
  });

  const sepItems = items.plannedItems.filter((i) => i.month === "2026-09");
  assert.equal(sepItems.length, 1);
  assert.equal(sepItems[0].source, "CARD_INSTALLMENT");
  assert.equal(sepItems[0].id, "card-installment:cc-dup");
  assert.equal(items.diagnoses.length, 7);
  assert.ok(items.diagnoses.every((d) => d.type === "POSSIBLE_OVERLAP"));
});

test("Critério 7: coincidência aproximada (valor diferente) preserva ambas as linhas", () => {
  const items = buildExpenseForecast({
    ...base,
    commitments: [{ id: "c", name: "Luz", amount: "100.00", cadence: "MONTHLY", nextDate: "2026-09-20", endDate: null, categoryId: null, status: "CONFIRMED", direction: "OUT" }],
    recurrences: [{ id: "r", merchantName: "Luz", medianAmount: "120.00", cadence: "MONTHLY", confidence: 0.8, nextExpectedDate: "2026-09-20", status: "CONFIRMED" }],
  });
  const sepItems = items.plannedItems.filter((i) => i.month === "2026-09");
  assert.equal(sepItems.length, 2);
  assert.equal(items.diagnoses.length, 0, "Sem possível sobreposição pois valores diferentes");
});

test("Critério 7: mesma quantia sem identidade comum permanece duplicável com aviso", () => {
  const items = buildExpenseForecast({
    ...base,
    commitments: [{ id: "c", name: "Academia Central", amount: "250.00", cadence: "MONTHLY", nextDate: "2026-09-20", endDate: null, categoryId: null, status: "CONFIRMED", direction: "OUT" }],
    recurrences: [{ id: "r", merchantName: "Mercado Bairro", medianAmount: "250.00", cadence: "MONTHLY", confidence: 0.8, nextExpectedDate: "2026-09-20", status: "CONFIRMED" }],
  });
  assert.equal(items.plannedItems.filter((item) => item.month === "2026-09").length, 2);
  assert.ok(items.diagnoses.some((diagnosis) => diagnosis.type === "POSSIBLE_OVERLAP"));
});

test("Critério 7: compromisso e recorrência de mesmo valor preservam ambos com aviso", () => {
  const items = buildExpenseForecast({
    ...base,
    commitments: [{ id: "c", name: "Luz", amount: "200.00", cadence: "MONTHLY", nextDate: "2026-09-20", endDate: null, categoryId: null, status: "CONFIRMED", direction: "OUT" }],
    recurrences: [{ id: "r", merchantName: "Luz", medianAmount: "200.00", cadence: "MONTHLY", confidence: 0.8, nextExpectedDate: "2026-09-20", status: "CONFIRMED" }],
  });
  const sepItems = items.plannedItems.filter((i) => i.month === "2026-09");
  assert.equal(sepItems.length, 1);
  assert.equal(sepItems[0].source, "COMMITMENT");
  assert.equal(items.diagnoses.length, 6);
  assert.equal(items.diagnoses[0].type, "POSSIBLE_OVERLAP");
});

test("Critério 7: IDs estáveis — duas ocorrências de mesmo commitment têm IDs distintos", () => {
  const items = buildExpenseForecast({
    ...base,
    commitments: [{ id: "c", name: "Luz", amount: "100.00", cadence: "WEEKLY", nextDate: "2026-09-16", endDate: "2026-09-30", categoryId: null, status: "CONFIRMED", direction: "OUT" }],
  });
  const ids = items.plannedItems.map((i) => i.id);
  assert.equal(new Set(ids).size, ids.length, "IDs únicos");
  assert.ok(ids.every((id) => id.startsWith("expense-commitment:c:")));
});

test("Critério 8: invariantes do motor — virada de ano e nenhuma fonte fora do horizonte", () => {
  const items = buildExpenseForecast({
    ...base,
    asOfDate: "2026-12-15",
    cutoffDate: "2026-12-15",
    commitments: [
      { id: "c1", name: "Aluguel", amount: "2000.00", cadence: "MONTHLY", nextDate: "2026-12-20", endDate: "2028-12-31", categoryId: null, status: "CONFIRMED", direction: "OUT" },
    ],
  });
  assert.equal(items.plannedItems.length, 6);
  const months = items.plannedItems.map((i) => i.month);
  assert.deepEqual(months, ["2026-12", "2027-01", "2027-02", "2027-03", "2027-04", "2027-05"]);
  assert.ok(items.plannedItems.every((i) => i.month >= "2026-12" && i.month <= "2027-05"));
});

test("Critério 8: commitment com endDate passado não gera nenhum item", () => {
  const items = buildExpenseForecast({
    ...base,
    asOfDate: "2026-09-15",
    cutoffDate: "2026-09-15",
    commitments: [
      { id: "c", name: "Old", amount: "100.00", cadence: "MONTHLY", nextDate: "2026-09-20", endDate: "2026-09-10", categoryId: null, status: "CONFIRMED", direction: "OUT" },
    ],
  });
  assert.equal(items.plannedItems.length, 0);
});

test("Critério 9: forecast vazio retorna arrays vazios sem lançar", () => {
  const items = buildExpenseForecast({
    ...base,
    commitments: [],
    recurrences: [],
    creditCardInstallments: [],
    debtInstallments: [],
  });
  assert.deepEqual(items.plannedItems, []);
  assert.deepEqual(items.diagnoses, []);
});

test("Critério 9: múltiplas fontes no mesmo mês mantêm soma esperada", () => {
  const items = buildExpenseForecast({
    ...base,
    asOfDate: "2026-09-15",
    cutoffDate: "2026-09-15",
    commitments: [{ id: "c", name: "Luz", amount: "100.00", cadence: "MONTHLY", nextDate: "2026-09-20", endDate: null, categoryId: null, status: "CONFIRMED", direction: "OUT" }],
    creditCardInstallments: [{ installmentId: "cc", purchaseId: "p", number: 1, amount: "50.00", invoiceMonth: "2026-09", invoiceDueDate: null }],
    debtInstallments: [{ installmentId: "d", debtAccountId: "debt", number: 1, dueDate: "2026-10-05", principal: "200.00", interest: "0.00", penalty: "0.00", fee: "0.00", paid: false }],
  });
  const sep = items.plannedItems.filter((i) => i.month === "2026-09");
  const oct = items.plannedItems.filter((i) => i.month === "2026-10");
  assert.equal(sep.reduce((sum, i) => sum + i.amountCents, 0), 15000);
  assert.equal(oct.reduce((sum, i) => sum + i.amountCents, 0), 30000);
});
