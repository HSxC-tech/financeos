import { MoneyLeakInsight, InsightInputTransaction } from "./types";

export function evaluateGrowth(input: {
  categoryName: string;
  currentCents: number;
  baselineCents: number;
  baselineDays: number;
  transactionIds: string[];
}): MoneyLeakInsight | null {
  if (input.baselineDays < 60) return null;
  if (input.baselineCents <= 0) return null;

  const deltaCents = input.currentCents - input.baselineCents;
  const isAboveThreshold = deltaCents >= 5000;
  const isAbovePercentage = input.currentCents >= Math.round(input.baselineCents * 1.2);

  if (!isAboveThreshold || !isAbovePercentage) return null;

  return {
    id: `growth-${input.categoryName.toLowerCase().replace(/\s+/g, "-")}`,
    kind: "GROWTH",
    title: `Crescimento de gastos em ${input.categoryName}`,
    explanation: `Gastos de R$ ${(input.currentCents / 100).toFixed(2)} superam o baseline histórico de R$ ${(input.baselineCents / 100).toFixed(2)} em R$ ${(deltaCents / 100).toFixed(2)}.`,
    currentCents: input.currentCents,
    baselineCents: input.baselineCents,
    deltaCents,
    annualizedCents: deltaCents * 12,
    transactionIds: input.transactionIds,
    confidence: 1,
  };
}

export function evaluateSmallFrequent(transactions: InsightInputTransaction[]): MoneyLeakInsight | null {
  const valid = transactions.filter(
    (t) =>
      !t.isTransfer &&
      !t.isRefund &&
      !t.isInvestment &&
      !t.isGoalContribution &&
      t.amountCents <= 5000 &&
      t.amountCents > 0
  );

  if (valid.length < 8) return null;

  const totalCents = valid.reduce((sum, t) => sum + t.amountCents, 0);
  if (totalCents < 20000) return null;

  return {
    id: "small-frequent-purchases",
    kind: "SMALL_FREQUENT",
    title: "Pequenos gastos frequentes",
    explanation: `Identificamos ${valid.length} transações de até R$ 50,00 totalizando R$ ${(totalCents / 100).toFixed(2)}.`,
    currentCents: totalCents,
    baselineCents: null,
    deltaCents: null,
    annualizedCents: totalCents * 12,
    transactionIds: valid.map((t) => t.id),
    confidence: 1,
  };
}

export function evaluateFinancialCharge(transactions: InsightInputTransaction[]): MoneyLeakInsight | null {
  const charges = transactions.filter(
    (t) =>
      !t.isTransfer &&
      !t.isRefund &&
      !t.isInvestment &&
      !t.isGoalContribution &&
      t.financialCharge === true &&
      t.amountCents > 0
  );

  if (charges.length === 0) return null;

  const totalCents = charges.reduce((sum, t) => sum + t.amountCents, 0);

  return {
    id: "financial-charges-alert",
    kind: "FINANCIAL_CHARGE",
    title: "Encargos e tarifas financeiras",
    explanation: `Identificamos R$ ${(totalCents / 100).toFixed(2)} em juros, tarifas ou tarifas bancárias no período.`,
    currentCents: totalCents,
    baselineCents: null,
    deltaCents: null,
    annualizedCents: totalCents * 12,
    transactionIds: charges.map((t) => t.id),
    confidence: 1,
  };
}

export function evaluateConfirmedRecurrence(input: {
  merchantName: string;
  monthlyMedianCents: number;
  transactionIds: string[];
}): MoneyLeakInsight {
  const annualizedCents = input.monthlyMedianCents * 12;
  return {
    id: `recurring-${input.merchantName.toLowerCase().replace(/\s+/g, "-")}`,
    kind: "RECURRING_IMPACT",
    title: `Impacto anual de assinatura: ${input.merchantName}`,
    explanation: `A assinatura mensal de R$ ${(input.monthlyMedianCents / 100).toFixed(2)} representa um compromisso anual de R$ ${(annualizedCents / 100).toFixed(2)}.`,
    currentCents: input.monthlyMedianCents,
    baselineCents: null,
    deltaCents: null,
    annualizedCents,
    transactionIds: input.transactionIds,
    confidence: 1,
  };
}
