import assert from "node:assert/strict";
import test from "node:test";
import { calculateGoalProgress } from "@/lib/finance/goals";

test("goal display caps progress without discarding contribution history", () => {
  assert.deepEqual(calculateGoalProgress(100, [{ amount: 70 }, { amount: 50 }]), { currentAmount: 120, displayedAmount: 100, progress: 1 });
});
