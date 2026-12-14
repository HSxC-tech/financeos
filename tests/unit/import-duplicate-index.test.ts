import assert from "node:assert/strict";
import test from "node:test";
import { buildDuplicateReviewIndex } from "../../lib/imports/duplicate-review-index";

test("indexa candidatas por conta, valor, descricao e janela de um dia", () => {
  const index = buildDuplicateReviewIndex([
    {
      accountId: "a",
      date: new Date("2026-07-10T12:00:00Z"),
      amount: 10,
      normalizedDescription: "mercado",
      description: "Mercado",
    },
  ]);

  assert.equal(index.find({ accountId: "a", parsedDate: new Date("2026-07-11T12:00:00Z"), parsedAmount: 10, normalizedDescription: "mercado" })?.description, "Mercado");
  assert.equal(index.find({ accountId: "b", parsedDate: new Date("2026-07-11T12:00:00Z"), parsedAmount: 10, normalizedDescription: "mercado" }), undefined);
});
