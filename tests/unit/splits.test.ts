import assert from "node:assert/strict";
import test from "node:test";
import { validateSplitAmounts } from "@/lib/finance/splits";

test("validateSplitAmounts returns ok when splits exactly match total", () => {
  assert.deepEqual(validateSplitAmounts(100, [50, 30, 20]), { ok: true });
});

test("validateSplitAmounts handles decimal comma correctly", () => {
  assert.deepEqual(validateSplitAmounts("10,50", ["5,25", "5,25"]), { ok: true });
});

test("validateSplitAmounts rejects zero split amount", () => {
  assert.deepEqual(validateSplitAmounts(100, [60, 40, 0]), {
    ok: false,
    error: "Split amounts must be positive",
  });
});

test("validateSplitAmounts rejects negative split amount", () => {
  assert.deepEqual(validateSplitAmounts(100, [75, -25]), {
    ok: false,
    error: "Split amounts must be positive",
  });
});

test("validateSplitAmounts rejects mismatched total", () => {
  assert.deepEqual(validateSplitAmounts(100, [40, 40]), {
    ok: false,
    error: "Split amounts do not match total",
  });
});

test("validateSplitAmounts handles string numbers with decimals correctly", () => {
  assert.deepEqual(validateSplitAmounts("99.99", ["33.33", "33.33", "33.33"]), { ok: true });
});
