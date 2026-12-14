import { Category, ClassificationRule, TransactionType } from "@prisma/client";
import { normalizeDescription } from "./normalizer";

export type ClassificationResult = {
  type: TransactionType;
  categoryId?: string;
  confidence: number;
  needsReview: boolean;
  explanation: string;
  source: "rule" | "heuristic" | "ai" | "manual";
};

export function classifyWithRules(input: { description: string; amount: number }, rules: ClassificationRule[]): ClassificationResult | null {
  const normalized = normalizeDescription(input.description);

  for (const rule of rules) {
    if (!rule.active) continue;
    const pattern = normalizeDescription(rule.pattern);
    const matched = rule.matchType === "contains" ? normalized.includes(pattern) : normalized === pattern;

    if (matched && rule.transactionType) {
      return {
        type: rule.transactionType,
        categoryId: rule.categoryId || undefined,
        confidence: rule.confidence,
        needsReview: rule.confidence < 0.95,
        explanation: `Regra '${rule.pattern}' aplicada.`,
        source: "rule",
      };
    }
  }

  return null;
}

export function classifyByBasicHeuristic(input: { description: string; amount: number }, categories: Category[]): ClassificationResult {
  const normalized = normalizeDescription(input.description);
  const isIncome = input.amount > 0;

  const guessCategory = (name: string) => categories.find((c) => normalizeDescription(c.name) === normalizeDescription(name));

  if (normalized.includes("PIX") && isIncome) {
    return {
      type: TransactionType.INCOME,
      categoryId: guessCategory("Trabalho")?.id,
      confidence: 0.65,
      needsReview: true,
      explanation: "Entrada via PIX detectada, mas precisa revisão.",
      source: "heuristic",
    };
  }

  return {
    type: isIncome ? TransactionType.INCOME : TransactionType.EXPENSE,
    categoryId: undefined,
    confidence: 0.4,
    needsReview: true,
    explanation: "Sem regra forte. Revisão necessária.",
    source: "heuristic",
  };
}
