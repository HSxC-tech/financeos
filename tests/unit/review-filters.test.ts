import assert from "node:assert/strict";
import test from "node:test";
import { buildReviewSearchWhere, reviewFilterWhere } from "@/lib/imports/review-filters";

test("review filter rules cover every displayed state", () => {
  assert.deepEqual(reviewFilterWhere("all"), {});
  assert.deepEqual(reviewFilterWhere("review"), { needsReview: true });
  assert.deepEqual(reviewFilterWhere("duplicates"), { duplicateReason: { not: null } });
  assert.deepEqual(reviewFilterWhere("ready"), { needsReview: false, isValid: true, ignored: false });
  assert.deepEqual(reviewFilterWhere("ignored"), { ignored: true });
  assert.deepEqual(reviewFilterWhere("invalid"), { isValid: false });
  assert.deepEqual(reviewFilterWhere("unknown"), {});
});

test("review search combines description, history, Brazilian amount and date", () => {
  assert.deepEqual(buildReviewSearchWhere(""), {});
  assert.deepEqual(buildReviewSearchWhere("Mercado"), {
    OR: [
      { parsedDescription: { contains: "Mercado", mode: "insensitive" } },
      { history: { contains: "Mercado", mode: "insensitive" } },
    ],
  });
  const numeric = buildReviewSearchWhere("1.234,56");
  assert.equal((numeric.OR as { parsedAmount?: { equals: number } }[])[2]?.parsedAmount?.equals, 1234.56);
  const dated = buildReviewSearchWhere("14/07/2026");
  assert.equal((dated.OR as { parsedDate?: { gte: Date; lt: Date } }[])[2]?.parsedDate?.gte.toISOString(), "2026-07-14T12:00:00.000Z");
});
