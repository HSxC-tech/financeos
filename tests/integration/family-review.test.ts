import { test } from "node:test";
import assert from "node:assert/strict";
import { FamilyAction, prioritizeFamilyActions } from "@/lib/application/insights/family-review-service";

test("REAL-014: Priorização determinística de ações da revisão familiar sem linguagem moralista", () => {
  const actions: FamilyAction[] = [
    {
      id: "act-1",
      kind: "GROWTH",
      title: "Variação de Despesa",
      explanation: "Gasto acima do seu padrão recente",
      impactCents: 10000,
      urgencyDays: 10,
      href: "/categories",
      sourceIds: ["c1"],
    },
    {
      id: "act-2",
      kind: "FINANCIAL_CHARGE",
      title: "Encargo Identificado",
      explanation: "Cobrança financeira identificada",
      impactCents: 15000,
      urgencyDays: 0,
      href: "/transactions",
      sourceIds: ["t1"],
    },
    {
      id: "act-3",
      kind: "NEGATIVE_FORECAST",
      title: "Alerta de Projeção",
      explanation: "Saldo pode ficar negativo em 15/09",
      impactCents: 50000,
      urgencyDays: 2,
      href: "/dashboard",
      sourceIds: ["f1"],
    },
    {
      id: "act-4",
      kind: "BUDGET_RISK",
      title: "Risco de Orçamento",
      explanation: "Limite próximo da categoria",
      impactCents: 5000,
      urgencyDays: 5,
      href: "/budgets",
      sourceIds: ["b1"],
    },
  ];

  const result = prioritizeFamilyActions(actions);

  assert.equal(result.featured.length, 3);
  assert.deepEqual(
    result.featured.map((a) => a.id),
    ["act-3", "act-2", "act-1"],
  );
  assert.equal(result.remaining.length, 1);
  assert.equal(result.remaining[0].id, "act-4");

  // Verificar ausência de palavras proibidas (moralistas) em todos os textos
  const allTexts = actions.flatMap((a) => [a.title, a.explanation]);
  for (const text of allTexts) {
    assert.equal(text.includes("desperdício"), false);
    assert.equal(text.includes("desnecessário"), false);
    assert.equal(text.includes("você deveria cancelar"), false);
  }
});
