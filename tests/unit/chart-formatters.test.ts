import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { formatBRL, formatCompactBRL, formatPercent } from "../../components/charts/core/chart-formatters";

describe("chart-formatters", () => {
  describe("formatBRL", () => {
    it("formata valores positivos", () => {
      assert.strictEqual(formatBRL(1234.56), "R$ 1.234,56");
      assert.strictEqual(formatBRL(1000), "R$ 1.000,00");
    });

    it("formata valores negativos", () => {
      assert.strictEqual(formatBRL(-500), "-R$ 500,00");
    });

    it("formata zero", () => {
      assert.strictEqual(formatBRL(0), "R$ 0,00");
    });
  });

  describe("formatCompactBRL", () => {
    it("formata valores grandes", () => {
      assert.strictEqual(formatCompactBRL(1234567), "R$ 1,2 mi");
      assert.strictEqual(formatCompactBRL(1000000), "R$ 1 mi");
    });

    it("formata valores pequenos", () => {
      assert.strictEqual(formatCompactBRL(500), "R$ 500");
      assert.strictEqual(formatCompactBRL(1000), "R$ 1 mil");
    });
  });

  describe("formatPercent", () => {
    it("formata valores decimais como percentual", () => {
      assert.strictEqual(formatPercent(0.254), "25,4%");
      assert.strictEqual(formatPercent(0.5), "50,0%");
      assert.strictEqual(formatPercent(1), "100,0%");
    });
  });
});
