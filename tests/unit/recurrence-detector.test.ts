import { test } from "node:test";
import assert from "node:assert/strict";
import { detectCadence } from "@/lib/application/recurrence/recurrence-detector";

test("detecção determinística de recorrência mensal e semanal", () => {
  const monthlyRows = [
    { id: "1", date: new Date("2026-01-10T12:00:00Z"), amountCents: 3990 },
    { id: "2", date: new Date("2026-02-10T12:00:00Z"), amountCents: 3990 },
    { id: "3", date: new Date("2026-03-11T12:00:00Z"), amountCents: 3990 },
  ];

  const weeklyRows = [
    { id: "w1", date: new Date("2026-01-02T12:00:00Z"), amountCents: 5000 },
    { id: "w2", date: new Date("2026-01-09T12:00:00Z"), amountCents: 5000 },
    { id: "w3", date: new Date("2026-01-16T12:00:00Z"), amountCents: 5000 },
    { id: "w4", date: new Date("2026-01-23T12:00:00Z"), amountCents: 5000 },
  ];

  const resMonthly = detectCadence(monthlyRows);
  assert.ok(resMonthly);
  assert.equal(resMonthly.cadence, "MONTHLY");

  const resWeekly = detectCadence(weeklyRows);
  assert.ok(resWeekly);
  assert.equal(resWeekly.cadence, "WEEKLY");

  // Menos de 3 ocorrências -> null
  assert.equal(detectCadence(monthlyRows.slice(0, 2)), null);

  // Transferência ou reembolso -> descartados
  const transferRows = monthlyRows.map((r) => ({ ...r, isTransfer: true }));
  assert.equal(detectCadence(transferRows), null);

  // Variação fora da tolerância (> 10% ou R$ 5) -> null
  const unstableRows = [
    { id: "u1", date: new Date("2026-01-10T12:00:00Z"), amountCents: 1000 },
    { id: "u2", date: new Date("2026-02-10T12:00:00Z"), amountCents: 5000 },
    { id: "u3", date: new Date("2026-03-10T12:00:00Z"), amountCents: 10000 },
  ];
  assert.equal(detectCadence(unstableRows), null);
});
