import assert from "node:assert/strict";
import test from "node:test";
import { sumProjectionAccountBalances } from "@/lib/application/planning/projection-account-balance";
import { buildMonthlyForecast, toCents } from "@/lib/application/planning/monthly-forecast-service";
import { presentProjection } from "@/lib/application/planning/projection-presentation";
import { calculatePurchaseForecastScenarios } from "@/lib/application/planning/purchase-simulation";

test("projection account balances preserve negative, positive and zero cents", () => {
  assert.equal(sumProjectionAccountBalances([{ currentBalance: "-100.00" }]), -10000);
  assert.equal(sumProjectionAccountBalances([{ currentBalance: "100.00" }]), 10000);
  assert.equal(sumProjectionAccountBalances([{ currentBalance: "0" }]), 0);
  assert.equal(sumProjectionAccountBalances([]), 0);
  assert.equal(sumProjectionAccountBalances([{ currentBalance: "200.00" }, { currentBalance: "-300.00" }]), -10000);
  assert.equal(sumProjectionAccountBalances([{ currentBalance: "-1.005" }]), -101);
  assert.equal(toCents("-100.00"), 10000, "transaction magnitude conversion must remain unchanged");
});

test("projection account balances reject unsafe individual amounts and accumulated totals", () => {
  assert.throws(() => sumProjectionAccountBalances([{ currentBalance: "90071992547409.92" }]), /segura/);
  assert.throws(() => sumProjectionAccountBalances([{ currentBalance: "-90071992547409.92" }]), /segura/);
  assert.throws(() => sumProjectionAccountBalances([{ currentBalance: "90071992547409.91" }, { currentBalance: "0.01" }]), /segura/);
});

test("negative account opening remains negative through presentation and purchase scenarios", () => {
  const openingBalanceCents = sumProjectionAccountBalances([{ currentBalance: "-100.00" }]);
  const engineInput = { asOfDate: "2026-10-12", cutoffDate: "2026-10-12", openingBalanceCents };
  const base = buildMonthlyForecast({ ...engineInput, plannedItems: [] });
  assert.ok(base.every((month) => month.closingBalanceCents === -10000));
  assert.ok(base.every((month) => presentProjection(month, true).negativeClosingBalance));
  const result = calculatePurchaseForecastScenarios({
    engineInput, horizonMonths: base.map((month) => month.month), accountsCount: 1,
    basePlannedItems: [], lowBalancePlannedItems: [], highBalancePlannedItems: [], rangeAvailable: true,
  }, { totalAmount: "30.00", installments: 1, firstMonth: base[0].month });
  assert.ok(result.simulatedMonths.every((month) => month.closingBalanceCents === -13000));
  assert.ok(result.simulatedLowBalanceMonths?.every((month) => month.closingBalanceCents === -13000));
  assert.ok(result.simulatedHighBalanceMonths?.every((month) => month.closingBalanceCents === -13000));
  assert.ok(base.every((month) => month.closingBalanceCents === -10000));
});
