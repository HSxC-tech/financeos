import assert from "node:assert/strict";
import test from "node:test";
import { addMoney, divideMoney, moneyToView } from "../../lib/finance/money-aggregate";

test("money aggregate keeps decimal precision until view conversion", () => {
  const total = addMoney(["0.10", "0.20", "1000000000.01"]);
  assert.equal(total.toFixed(2), "1000000000.31");
  assert.equal(moneyToView(total), 1000000000.31);
  assert.equal(divideMoney("1.00", "3.00", 4), "0.3333");
});
