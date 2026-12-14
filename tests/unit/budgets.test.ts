import assert from "node:assert/strict";
import test from "node:test";
import { calculateBudgetProgress } from "@/lib/finance/budgets";

test("budget progress reports remaining and deterministic over-budget state", () => {
  assert.deepEqual(calculateBudgetProgress(100, 125), { planned: 100, actual: 125, remaining: -25, overBudget: true, utilization: 1.25 });
});
