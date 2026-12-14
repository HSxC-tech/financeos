export type MoneyLeakKind = "GROWTH" | "SMALL_FREQUENT" | "FINANCIAL_CHARGE" | "RECURRING_IMPACT";

export type MoneyLeakInsight = {
  id: string;
  kind: MoneyLeakKind;
  title: string;
  explanation: string;
  currentCents: number;
  baselineCents: number | null;
  deltaCents: number | null;
  annualizedCents: number | null;
  transactionIds: string[];
  confidence: 1;
};

export type InsightInputTransaction = {
  id: string;
  date: Date;
  amountCents: number;
  categoryId?: string | null;
  categoryName?: string | null;
  merchantId?: string | null;
  merchantName?: string | null;
  isTransfer?: boolean;
  isRefund?: boolean;
  isInvestment?: boolean;
  isGoalContribution?: boolean;
  financialCharge?: boolean;
};
