import { test } from "node:test";
import assert from "node:assert/strict";
import {
  evaluateGrowth,
  evaluateSmallFrequent,
  evaluateFinancialCharge,
} from "@/lib/application/insights/money-leak-engine";

test("Motor determinístico de vazamentos (Regras puras)", () => {
  const g1 = evaluateGrowth({
    categoryName: "Restaurantes",
    currentCents: 42000,
    baselineCents: 30000,
    baselineDays: 60,
    transactionIds: ["t1", "t2"],
  });

  assert.ok(g1);
  assert.equal(g1.kind, "GROWTH");
  assert.equal(g1.deltaCents, 12000);
  assert.equal(g1.confidence, 1);

  const g2 = evaluateGrowth({
    categoryName: "Restaurantes",
    currentCents: 34000,
    baselineCents: 30000,
    baselineDays: 60,
    transactionIds: ["t1"],
  });
  assert.equal(g2, null);

  const smallTxList = Array.from({ length: 10 }, (_, i) => ({
    id: `small-${i}`,
    date: new Date(),
    amountCents: 2500,
  }));

  const sf1 = evaluateSmallFrequent(smallTxList);
  assert.ok(sf1);
  assert.equal(sf1.kind, "SMALL_FREQUENT");
  assert.equal(sf1.currentCents, 25000);
  assert.equal(sf1.transactionIds.length, 10);
  assert.equal(sf1.confidence, 1);

  const fc1 = evaluateFinancialCharge([
    { id: "charge-1", date: new Date(), amountCents: 1500, financialCharge: true },
  ]);
  assert.ok(fc1);
  assert.equal(fc1.kind, "FINANCIAL_CHARGE");
  assert.equal(fc1.currentCents, 1500);
});
