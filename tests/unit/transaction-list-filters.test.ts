import assert from "node:assert/strict";
import test from "node:test";
import { resolveTransactionListFilters, resolveTransactionPagination } from "@/lib/finance/transaction-list-filters";

const now = new Date("2026-08-13T12:00:00.000Z");

test("transaction list filters resolve every supported period preset", () => {
  for (const period of ["today", "week", "month", "prev_month", "quarter", "half", "year"] as const) {
    const filters = resolveTransactionListFilters({ period }, now);
    assert.equal(filters.period.preset, period);
    assert.ok(filters.dateWhere, `${period} should produce a date range`);
  }
});

test("custom period and legacy month produce the same inclusive monthly range", () => {
  const custom = resolveTransactionListFilters({ period: "custom", from: "2026-06-01", to: "2026-06-30" }, now);
  const legacyMonth = resolveTransactionListFilters({ month: "2026-06" }, now);

  assert.deepEqual(custom.dateWhere, legacyMonth.dateWhere);
});

test("changing a filter leaves pagination at the first page unless an explicit valid page is supplied", () => {
  const filters = resolveTransactionListFilters({ period: "year", category: "category-1", page: "not-a-page", pageSize: "7" }, now);
  assert.equal(filters.page, 1);
  assert.equal(filters.pageSize, 20);

  const explicitPage = resolveTransactionListFilters({ period: "year", page: "3", pageSize: "100" }, now);
  assert.equal(resolveTransactionPagination(350, explicitPage).page, 3);
  assert.equal(explicitPage.pageSize, 100);
});
