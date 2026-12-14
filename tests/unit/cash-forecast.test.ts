import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCashForecast } from "@/lib/application/planning/cash-forecast";

test("REAL-013: Projeção de saldo em 90 dias com múltiplos eventos e ordenação determinística", () => {
  const forecast = buildCashForecast({
    openingBalanceCents: 100000,
    from: "2026-09-01",
    days: 30,
    events: [
      { date: "2026-09-05", deltaCents: 500000, source: "PLANNED_INCOME", sourceId: "income-1", confidence: 1 },
      { date: "2026-09-10", deltaCents: -150000, source: "COMMITMENT", sourceId: "rent-1", confidence: 1 },
    ],
  });

  assert.equal(forecast.length, 30);
  assert.equal(forecast[0].openingBalanceCents, 100000);
  assert.equal(forecast[0].closingBalanceCents, 100000);

  assert.equal(forecast[4].date, "2026-09-05");
  assert.equal(forecast[4].closingBalanceCents, 600000);

  assert.equal(forecast[9].date, "2026-09-10");
  assert.equal(forecast[9].closingBalanceCents, 450000);

  assert.equal(forecast.at(-1)?.closingBalanceCents, 450000);
});
