import { test } from "node:test";
import assert from "node:assert/strict";
import { prioritizeFamilyActions } from "@/lib/application/insights/family-review-service";

test("REAL-014: Priorização determinística de ações familiares e limite de 3 em destaque", () => {
  const actions = prioritizeFamilyActions([
    { id: "fee", impactCents: 5000, urgencyDays: 0, kind: "FINANCIAL_CHARGE", title: "Taxa", explanation: "Cobrança financeira identificada", href: "/transactions", sourceIds: ["t1"] },
    { id: "forecast", impactCents: 30000, urgencyDays: 5, kind: "NEGATIVE_FORECAST", title: "Saldo negativo", explanation: "Saldo pode ficar negativo em 05/09", href: "/dashboard", sourceIds: ["f1"] },
    { id: "growth", impactCents: 15000, urgencyDays: 30, kind: "GROWTH", title: "Crescimento", explanation: "Gasto acima do seu padrão recente", href: "/categories", sourceIds: ["t2"] },
    { id: "budget", impactCents: 10000, urgencyDays: 10, kind: "BUDGET_RISK", title: "Orçamento", explanation: "Limite próximo", href: "/budgets", sourceIds: ["b1"] },
  ]);

  assert.deepEqual(actions.featured.map((item) => item.id), ["forecast", "growth", "budget"]);
  assert.deepEqual(actions.remaining.map((item) => item.id), ["fee"]);
});
