import { MoneyLeakInsight } from "./types";
import { ForecastEvent } from "@/lib/application/planning/cash-forecast";

export type FamilyActionKind =
  | "FINANCIAL_CHARGE"
  | "NEGATIVE_FORECAST"
  | "GROWTH"
  | "BUDGET_RISK";

export type FamilyAction = {
  id: string;
  kind: FamilyActionKind;
  title: string;
  explanation: string;
  impactCents: number;
  urgencyDays: number;
  href: string;
  sourceIds: string[];
};

export type FamilyFinancialReview = {
  period: { start: string; end: string };
  headline: {
    incomeCents: number;
    realExpenseCents: number;
    savingsCents: number;
    closingBalanceCents: number;
  };
  leaks: MoneyLeakInsight[];
  upcoming: ForecastEvent[];
  featuredActions: FamilyAction[];
  remainingActions: FamilyAction[];
  generatedAt: string;
};

export function prioritizeFamilyActions(actions: FamilyAction[]): {
  featured: FamilyAction[];
  remaining: FamilyAction[];
} {
  const sorted = [...actions].sort((a, b) => {
    if (b.impactCents !== a.impactCents) {
      return b.impactCents - a.impactCents;
    }
    if (a.urgencyDays !== b.urgencyDays) {
      return a.urgencyDays - b.urgencyDays;
    }
    return a.id.localeCompare(b.id);
  });

  return {
    featured: sorted.slice(0, 3),
    remaining: sorted.slice(3),
  };
}
