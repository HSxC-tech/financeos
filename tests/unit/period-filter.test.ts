import assert from "node:assert/strict";
import test from "node:test";
import { resolvePeriod, getPeriodDateWhere } from "@/lib/finance/period-filter";

const now = new Date("2026-07-15T12:00:00.000Z");

test("resolvePeriod: today returns start/end of day", () => {
  const result = resolvePeriod({ preset: "today" }, now);
  assert.ok(result);
  assert.equal(result.gte.getUTCHours(), 0);
  assert.equal(result.gte.getUTCMinutes(), 0);
  assert.equal(result.lt.getUTCHours(), 0);
  assert.equal(result.lt.getUTCMinutes(), 0);
  assert.ok(result.lt.getTime() > result.gte.getTime());
});

test("resolvePeriod: week returns Monday 00:00 to next Monday", () => {
  const result = resolvePeriod({ preset: "week" }, now);
  assert.ok(result);
  // 2026-07-15 is a Wednesday; week starts Monday 2026-07-13
  assert.equal(result.gte.getUTCDay(), 1);
  assert.equal(result.lt.getUTCDay(), 1);
  assert.ok(result.lt.getTime() > result.gte.getTime());
});

test("resolvePeriod: month returns first day to first day next month", () => {
  const result = resolvePeriod({ preset: "month" }, now);
  assert.ok(result);
  assert.equal(result.gte.getUTCDate(), 1);
  assert.equal(result.gte.getUTCMonth(), 6);
  assert.equal(result.lt.getUTCMonth(), 7);
  assert.equal(result.gte.getUTCDate(), 1);
});

test("resolvePeriod: prev_month returns previous month range", () => {
  const result = resolvePeriod({ preset: "prev_month" }, now);
  assert.ok(result);
  assert.equal(result.gte.getUTCMonth(), 5);
  assert.equal(result.lt.getUTCMonth(), 6);
});

test("resolvePeriod: quarter returns quarter start/end", () => {
  const result = resolvePeriod({ preset: "quarter" }, now);
  assert.ok(result);
  // July is Q3 (month 6); quarter starts July 1
  assert.equal(result.gte.getUTCMonth(), 6);
  assert.equal(result.lt.getUTCMonth(), 9);
});

test("resolvePeriod: half returns half-year start/end", () => {
  const result = resolvePeriod({ preset: "half" }, now);
  assert.ok(result);
  // July is in second half
  assert.equal(result.gte.getUTCMonth(), 6);
  assert.equal(result.lt.getUTCMonth(), 0);
  assert.equal(result.lt.getUTCFullYear(), 2027);
});

test("resolvePeriod: year returns Jan 1 to Jan 1 next year", () => {
  const result = resolvePeriod({ preset: "year" }, now);
  assert.ok(result);
  assert.equal(result.gte.getUTCMonth(), 0);
  assert.equal(result.gte.getUTCDate(), 1);
  assert.equal(result.lt.getUTCMonth(), 0);
  assert.equal(result.lt.getUTCFullYear(), 2027);
});

test("resolvePeriod: custom uses provided from/to dates", () => {
  const result = resolvePeriod(
    { preset: "custom", from: "2026-06-01", to: "2026-06-30" },
    now,
  );
  assert.ok(result);
  assert.equal(result.gte.toISOString().slice(0, 10), "2026-06-01");
  assert.equal(result.lt.toISOString().slice(0, 10), "2026-07-01");
});

test("resolvePeriod: custom without from/to returns null", () => {
  assert.equal(resolvePeriod({ preset: "custom" }, now), null);
});

test("getPeriodDateWhere returns undefined for custom without dates", () => {
  assert.equal(getPeriodDateWhere({ preset: "custom" }, now), undefined);
});

test("getPeriodDateWhere returns date range for custom with dates", () => {
  const result = getPeriodDateWhere({ preset: "custom", from: "2026-01-01", to: "2026-01-31" }, now);
  assert.ok(result);
  assert.ok(result.gte);
  assert.ok(result.lt);
});
