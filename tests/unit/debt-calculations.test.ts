import { test } from "node:test";
import assert from "node:assert/strict";
import { allocateDebtPayment } from "@/lib/application/debts/debt-calculations";

test("Decomposição de pagamento de dívida em principal e encargos", () => {
  const payment = allocateDebtPayment({
    paymentCents: 50000,
    feeCents: 1000,
    penaltyCents: 2000,
    interestCents: 7000,
    principalDueCents: 60000,
  });

  assert.deepEqual(payment, {
    feeCents: 1000,
    penaltyCents: 2000,
    interestCents: 7000,
    principalCents: 40000,
    unappliedCents: 0,
  });

  const insufficient = allocateDebtPayment({
    paymentCents: 2500,
    feeCents: 1000,
    penaltyCents: 2000,
    interestCents: 7000,
    principalDueCents: 60000,
  });

  assert.deepEqual(insufficient, {
    feeCents: 1000,
    penaltyCents: 1500,
    interestCents: 0,
    principalCents: 0,
    unappliedCents: 0,
  });
});
