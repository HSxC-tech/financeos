import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveBudgetLimit, BudgetLimitInput } from "@/lib/application/planning/budget-rule-service";

test("Cálculo e validações de limite de orçamento (resolveBudgetLimit)", () => {
  assert.equal(
    resolveBudgetLimit({ income: "5000.00", percentage: "20" }).toFixed(2),
    "1000.00"
  );

  assert.equal(
    resolveBudgetLimit({ fixedAmount: "350.55" }).toFixed(2),
    "350.55"
  );

  assert.throws(
    () => resolveBudgetLimit({ income: "5000", percentage: "20", fixedAmount: "100" } as unknown as BudgetLimitInput),
    /uma forma/
  );

  assert.equal(
    resolveBudgetLimit({ income: "3333.33", percentage: "7.5" }).toFixed(2),
    "250.00"
  );

  assert.throws(
    () => resolveBudgetLimit({ income: "5000", percentage: "100.01" }),
    /entre 0.01 e 100/
  );
});
