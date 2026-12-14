import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveInvoiceMonth, splitInstallments } from "@/lib/application/credit-cards/billing-cycle";

test("Ciclo de fatura de cartão e divisão de parcelas com centavos residuais", () => {
  assert.equal(resolveInvoiceMonth({ purchaseDate: "2026-08-09T12:00:00Z", closingDay: 10 }), "2026-08");
  assert.equal(resolveInvoiceMonth({ purchaseDate: "2026-08-11T12:00:00Z", closingDay: 10 }), "2026-09");

  const installments = splitInstallments(10000, 3);
  assert.deepEqual(installments, [3334, 3333, 3333]);
  assert.equal(installments.reduce((sum, cents) => sum + cents, 0), 10000);

  assert.equal(resolveInvoiceMonth({ purchaseDate: "2026-12-15T12:00:00Z", closingDay: 10 }), "2027-01");
});
