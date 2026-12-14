import assert from "node:assert/strict";
import test from "node:test";
import { parseFiltersFromUrl, serializeFiltersToUrl, validatePeriod, resolveShortcut, resolveComparisonPeriod, DEFAULT_FILTERS, PERIOD_SHORTCUTS } from "../../lib/analytics/analytics-filters";
import type { AnalyticsFilters } from "../../lib/analytics/analytics-filters";

test("parseFiltersFromUrl returns defaults for empty params", () => {
  const result = parseFiltersFromUrl({});
  // DEFAULT_FILTERS has startDate, endDate, granularity
  // The function returns all properties with undefined for optional ones
  assert.equal(result.startDate, DEFAULT_FILTERS.startDate);
  assert.equal(result.endDate, DEFAULT_FILTERS.endDate);
  assert.equal(result.granularity, DEFAULT_FILTERS.granularity);
  assert.equal(result.accountIds, undefined);
  assert.equal(result.compareWith, undefined);
  assert.equal(result.status, undefined);
});

test("parseFiltersFromUrl returns defaults for invalid params", () => {
  const result = parseFiltersFromUrl({ start: "invalid", end: "invalid" });
  assert.equal(result.startDate, DEFAULT_FILTERS.startDate);
  assert.equal(result.endDate, DEFAULT_FILTERS.endDate);
  assert.equal(result.granularity, DEFAULT_FILTERS.granularity);
});

test("parseFiltersFromUrl parses valid account IDs with valid dates", () => {
  const result = parseFiltersFromUrl({ accounts: "acc1,acc2,acc3", start: "2026-01-01", end: "2026-06-30" });
  assert.deepEqual(result.accountIds, ["acc1", "acc2", "acc3"]);
});

test("parseFiltersFromUrl ignores empty account IDs", () => {
  const result = parseFiltersFromUrl({ accounts: "acc1,,acc2", start: "2026-01-01", end: "2026-06-30" });
  assert.deepEqual(result.accountIds, ["acc1", "acc2"]);
});

test("parseFiltersFromUrl validates period max 24 months", () => {
  const result = parseFiltersFromUrl({ start: "2020-01-01", end: "2025-01-01" });
  assert.equal(result.startDate, DEFAULT_FILTERS.startDate);
  assert.equal(result.endDate, DEFAULT_FILTERS.endDate);
});

test("parseFiltersFromUrl validates period max 366 days", () => {
  // 2025-01-01 to 2026-01-03 = 367 days (exceeds 366)
  const result = parseFiltersFromUrl({ start: "2025-01-01", end: "2026-01-03" });
  assert.equal(result.startDate, DEFAULT_FILTERS.startDate);
  assert.equal(result.endDate, DEFAULT_FILTERS.endDate);
});

test("parseFiltersFromUrl validates start before end", () => {
  const result = parseFiltersFromUrl({ start: "2026-06-30", end: "2026-01-01" });
  assert.equal(result.startDate, DEFAULT_FILTERS.startDate);
  assert.equal(result.endDate, DEFAULT_FILTERS.endDate);
});

test("parseFiltersFromUrl parses granularity with valid dates", () => {
  const result = parseFiltersFromUrl({ granularity: "daily", start: "2026-01-01", end: "2026-06-30" });
  assert.equal(result.granularity, "daily");
});

test("parseFiltersFromUrl parses status filter with valid dates", () => {
  const result = parseFiltersFromUrl({ status: "reviewing", start: "2026-01-01", end: "2026-06-30" });
  assert.equal(result.status, "reviewing");
});

test("parseFiltersFromUrl parses compareWith with valid dates", () => {
  const result = parseFiltersFromUrl({ compare: "previous", start: "2026-01-01", end: "2026-06-30" });
  assert.equal(result.compareWith, "previous");
});

test("serializeFiltersToUrl serializes account IDs", () => {
  const filters: AnalyticsFilters = { ...DEFAULT_FILTERS, accountIds: ["acc1", "acc2"] };
  const params = serializeFiltersToUrl(filters);
  assert.equal(params.get("accounts"), "acc1,acc2");
});

test("serializeFiltersToUrl omits accounts when all selected", () => {
  const filters: AnalyticsFilters = { ...DEFAULT_FILTERS, accountIds: [] };
  const params = serializeFiltersToUrl(filters);
  assert.equal(params.has("accounts"), false);
});

test("serializeFiltersToUrl always serializes start and end", () => {
  const filters: AnalyticsFilters = { ...DEFAULT_FILTERS };
  const params = serializeFiltersToUrl(filters);
  assert.ok(params.has("start"));
  assert.ok(params.has("end"));
});

test("serializeFiltersToUrl omits granularity when default", () => {
  const filters: AnalyticsFilters = { ...DEFAULT_FILTERS };
  const params = serializeFiltersToUrl(filters);
  assert.equal(params.has("granularity"), false);
});

test("serializeFiltersToUrl includes granularity when not default", () => {
  const filters: AnalyticsFilters = { ...DEFAULT_FILTERS, granularity: "daily" };
  const params = serializeFiltersToUrl(filters);
  assert.equal(params.get("granularity"), "daily");
});

test("serializeFiltersToUrl omits status when default", () => {
  const filters: AnalyticsFilters = { ...DEFAULT_FILTERS };
  const params = serializeFiltersToUrl(filters);
  assert.equal(params.has("status"), false);
});

test("serializeFiltersToUrl includes status when not default", () => {
  const filters: AnalyticsFilters = { ...DEFAULT_FILTERS, status: "reviewing" };
  const params = serializeFiltersToUrl(filters);
  assert.equal(params.get("status"), "reviewing");
});

test("serializeFiltersToUrl includes compareWith when set", () => {
  const filters: AnalyticsFilters = { ...DEFAULT_FILTERS, compareWith: "yearAgo" };
  const params = serializeFiltersToUrl(filters);
  assert.equal(params.get("compare"), "yearAgo");
});

test("resolveComparisonPeriod preserves period duration", () => {
  assert.deepEqual(resolveComparisonPeriod("previous", "2026-07-10", "2026-07-16"), {
    startDate: "2026-07-03",
    endDate: "2026-07-09",
  });
  assert.deepEqual(resolveComparisonPeriod("yearAgo", "2026-07-10", "2026-07-16"), {
    startDate: "2025-07-10",
    endDate: "2025-07-16",
  });
});

test("validatePeriod returns valid for correct period", () => {
  const start = new Date("2026-01-01T00:00:00Z");
  const end = new Date("2026-06-30T00:00:00Z");
  const result = validatePeriod(start, end);
  assert.equal(result.valid, true);
});

test("validatePeriod returns invalid when start after end", () => {
  const start = new Date("2026-06-30T00:00:00Z");
  const end = new Date("2026-01-01T00:00:00Z");
  const result = validatePeriod(start, end);
  assert.equal(result.valid, false);
  assert.ok(result.error?.includes("inicial"));
});

test("validatePeriod returns invalid when exceeds 366 days", () => {
  // 2025-01-01 to 2026-01-03 = 367 days
  const start = new Date("2025-01-01T00:00:00Z");
  const end = new Date("2026-01-03T00:00:00Z");
  const result = validatePeriod(start, end);
  assert.equal(result.valid, false);
  assert.ok(result.error?.includes("366"));
});

test("resolveShortcut returns correct period for last-7-days", () => {
  // Use a date at noon UTC to avoid timezone issues
  const today = new Date(Date.UTC(2026, 6, 24, 12, 0, 0)); // July 24, 2026
  const result = resolveShortcut("last-7-days", today);
  const start = new Date(result.start + "T00:00:00Z");
  const end = new Date(result.end + "T00:00:00Z");
  assert.equal(end.getUTCDate(), 24);
  assert.equal(start.getUTCDate(), 18);
});

test("resolveShortcut returns correct period for last-30-days", () => {
  const today = new Date(Date.UTC(2026, 6, 24, 12, 0, 0));
  const result = resolveShortcut("last-30-days", today);
  const start = new Date(result.start + "T00:00:00Z");
  const end = new Date(result.end + "T00:00:00Z");
  assert.equal(end.getUTCDate(), 24);
  assert.equal(start.getUTCDate(), 25);
});

test("resolveShortcut returns correct period for this-month", () => {
  const today = new Date(Date.UTC(2026, 6, 24, 12, 0, 0));
  const result = resolveShortcut("this-month", today);
  const start = new Date(result.start + "T00:00:00Z");
  const end = new Date(result.end + "T00:00:00Z");
  assert.equal(start.getUTCDate(), 1);
  assert.equal(start.getUTCMonth(), 6); // July
  assert.equal(end.getUTCMonth(), 6);
  assert.equal(end.getUTCDate(), 31);
});

test("resolveShortcut returns correct period for last-month", () => {
  const today = new Date(Date.UTC(2026, 6, 24, 12, 0, 0));
  const result = resolveShortcut("last-month", today);
  const start = new Date(result.start + "T00:00:00Z");
  const end = new Date(result.end + "T00:00:00Z");
  assert.equal(start.getUTCMonth(), 5); // June
  assert.equal(start.getUTCDate(), 1);
  assert.equal(end.getUTCMonth(), 5);
  assert.equal(end.getUTCDate(), 30);
});

test("resolveShortcut returns correct period for last-3-months", () => {
  const today = new Date(Date.UTC(2026, 6, 24, 12, 0, 0));
  const result = resolveShortcut("last-3-months", today);
  const start = new Date(result.start + "T00:00:00Z");
  assert.equal(start.getUTCMonth(), 4); // May
  assert.equal(start.getUTCDate(), 1);
});

test("resolveShortcut returns correct period for last-6-months", () => {
  const today = new Date(Date.UTC(2026, 6, 24, 12, 0, 0));
  const result = resolveShortcut("last-6-months", today);
  const start = new Date(result.start + "T00:00:00Z");
  assert.equal(start.getUTCMonth(), 1); // February
  assert.equal(start.getUTCDate(), 1);
});

test("resolveShortcut returns correct period for this-year", () => {
  const today = new Date(Date.UTC(2026, 6, 24, 12, 0, 0));
  const result = resolveShortcut("this-year", today);
  const start = new Date(result.start + "T00:00:00Z");
  assert.equal(start.getUTCMonth(), 0); // January
  assert.equal(start.getUTCDate(), 1);
});

test("PERIOD_SHORTCUTS has all required shortcuts", () => {
  const values = PERIOD_SHORTCUTS.map((s) => s.value);
  assert.ok(values.includes("last-7-days"));
  assert.ok(values.includes("last-30-days"));
  assert.ok(values.includes("this-month"));
  assert.ok(values.includes("last-month"));
  assert.ok(values.includes("last-3-months"));
  assert.ok(values.includes("last-6-months"));
  assert.ok(values.includes("this-year"));
});
