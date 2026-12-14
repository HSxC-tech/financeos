import assert from "node:assert/strict";
import test from "node:test";
import { reconcileBalances } from "@/lib/imports/reconciliation";

test("reconciles statement balances in file order without turning balances into transactions", () => {
  const result = reconcileBalances([{ amount: -103.4, balanceAfter: 109.25, rowNumber: 7 }, { amount: 2.1, balanceAfter: 111.35, rowNumber: 8 }, { amount: 1, balanceAfter: 114, rowNumber: 9 }]);
  assert.equal(result.checked, 2);
  assert.deepEqual(result.discrepancies, [{ rowNumber: 9, expected: 112.35, actual: 114 }]);
});
