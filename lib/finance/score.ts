export type FinancialScoreInput = {
  categorizedRate: number;
  savingsRate: number;
  budgetUsageRate: number;
  emergencyReserveMonths: number;
  debtToIncomeRate: number;
  positiveMonthsRate: number;
};

function clamp01(value: number) {
  return Math.max(0, Math.min(1, value));
}

export function calculateFinancialScore(input: FinancialScoreInput) {
  const dataControl = clamp01(input.categorizedRate);
  const savings = clamp01(input.savingsRate / 0.3);
  const budget = clamp01(1 - Math.max(0, input.budgetUsageRate - 1));
  const reserve = clamp01(input.emergencyReserveMonths / 6);
  const debt = clamp01(1 - input.debtToIncomeRate);
  const consistency = clamp01(input.positiveMonthsRate);

  const score01 =
    dataControl * 0.15 +
    savings * 0.25 +
    budget * 0.2 +
    reserve * 0.2 +
    debt * 0.1 +
    consistency * 0.1;

  return Math.round(score01 * 100) / 10;
}
