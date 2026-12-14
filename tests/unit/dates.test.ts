import assert from "node:assert/strict";
import test from "node:test";
import { competenceMonthFromDate, currentCompetenceMonth, financeTimeZone } from "@/lib/finance/dates";

test("competenceMonthFromDate returns canonical YYYY-MM for date-only strings", () => {
  assert.equal(competenceMonthFromDate("2026-06-01"), "2026-06");
  assert.equal(competenceMonthFromDate("2026-12-31"), "2026-12");
});

test("competenceMonthFromDate follows FinanceOS timezone policy at UTC boundaries", () => {
  assert.equal(financeTimeZone, "America/Sao_Paulo");
  assert.equal(competenceMonthFromDate(new Date("2026-07-01T02:30:00.000Z")), "2026-06");
  assert.equal(competenceMonthFromDate(new Date("2026-07-01T03:30:00.000Z")), "2026-07");
});

test("currentCompetenceMonth is deterministic when clock is injected", () => {
  assert.equal(currentCompetenceMonth(new Date("2026-03-15T12:00:00.000Z")), "2026-03");
});
