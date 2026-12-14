import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveExpenseProfile } from "@/lib/application/expense-profile/expense-profile-service";

test("precedência de perfil de despesa (Merchant > Category > None)", () => {
  const res1 = resolveExpenseProfile({
    category: { necessity: "ESSENTIAL", variability: "VARIABLE" },
    merchant: { necessity: "DISCRETIONARY", variability: "FIXED" },
  });

  assert.deepEqual(res1, {
    necessity: "DISCRETIONARY",
    variability: "FIXED",
    financialCharge: false,
    source: "MERCHANT",
  });

  const res2 = resolveExpenseProfile({
    category: { necessity: "ESSENTIAL", variability: "FIXED", financialCharge: true },
    merchant: null,
  });

  assert.deepEqual(res2, {
    necessity: "ESSENTIAL",
    variability: "FIXED",
    financialCharge: true,
    source: "CATEGORY",
  });

  const res3 = resolveExpenseProfile({ category: null, merchant: null });
  assert.deepEqual(res3, {
    necessity: "UNCLASSIFIED",
    variability: "UNCLASSIFIED",
    financialCharge: false,
    source: "NONE",
  });
});
