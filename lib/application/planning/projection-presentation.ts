import type { MonthlyForecast } from "@/lib/application/planning/monthly-forecast-service";

export type PresentedProjection = {
  month: string;
  resultCents: number | null;
  cashVariationCents: number | null;
  closingBalanceCents: number | null;
  operatingDeficit: boolean;
  negativeClosingBalance: boolean;
};

export function presentProjection(month: MonthlyForecast, balanceKnown: boolean): PresentedProjection {
  const hasSources = month.sources.length > 0;
  const result = hasSources ? month.resultCents : null;
  const cashVariation = hasSources ? month.cashSurplusCents : null;
  const closing = balanceKnown ? month.closingBalanceCents : null;

  return {
    month: month.month,
    resultCents: result,
    cashVariationCents: cashVariation,
    closingBalanceCents: closing,
    operatingDeficit: result !== null && result < 0,
    negativeClosingBalance: closing !== null && closing < 0,
  };
}
