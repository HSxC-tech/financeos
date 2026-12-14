import assert from "node:assert/strict";
import test from "node:test";
import { addMoney, formatMoneyBRL, moneyToDatabaseString, subtractMoney, toMoneyDecimal } from "@/lib/finance/canonical-money";

test("toMoneyDecimal normalizes decimal comma and rounds half up to two places", () => {
  assert.equal(moneyToDatabaseString("R$ 1.234,565"), "1234.57");
  assert.equal(moneyToDatabaseString("10.004"), "10.00");
  assert.equal(moneyToDatabaseString("10.005"), "10.01");
});

test("money operations preserve negative values and decimal precision", () => {
  assert.equal(addMoney(["100.10", "-25.55", "0.45"]).toFixed(2), "75.00");
  assert.equal(subtractMoney("10.00", "13.35").toFixed(2), "-3.35");
  assert.equal(toMoneyDecimal("-0,005").toFixed(2), "-0.01");
});

test("formatMoneyBRL is isolated display formatting", () => {
  assert.equal(formatMoneyBRL("1234.5"), "R$ 1.234,50");
});
