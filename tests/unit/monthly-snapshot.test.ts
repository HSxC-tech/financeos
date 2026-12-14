import assert from "node:assert/strict";
import test from "node:test";
import { Direction, TransactionStatus, TransactionType } from "@prisma/client";
import { buildMonthlySnapshot } from "@/lib/finance/monthly-snapshot";
test("monthly snapshot fingerprint is deterministic and excludes non-confirmed values from summary", () => { const rows = [{ id: "a", date: new Date("2026-07-01T12:00:00Z"), amount: 100, type: TransactionType.INCOME, direction: Direction.IN, status: TransactionStatus.CONFIRMED }, { id: "b", date: new Date("2026-07-02T12:00:00Z"), amount: 99, type: TransactionType.EXPENSE, direction: Direction.OUT, status: TransactionStatus.PENDING }]; const first = buildMonthlySnapshot("2026-07", rows); assert.equal(first.summary.income, 100); assert.equal(first.summary.realExpenses, 0); assert.equal(first.fingerprint, buildMonthlySnapshot("2026-07", [...rows].reverse()).fingerprint); });
