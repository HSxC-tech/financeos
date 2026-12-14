import { TransactionType, Direction, TransactionStatus } from "@prisma/client";

export type Granularity = "daily" | "monthly";

export interface AnalyticsQuery {
  userId: string;
  startDate: string;
  endDate: string;
  accountIds?: string[];
  categoryIds?: string[];
  granularity: Granularity;
  compareWith?: "previous" | "yearAgo";
  status?: TransactionStatus;
}

export interface TransactionSummary {
  id: string;
  date: string;
  type: TransactionType;
  direction: Direction;
  amount: number;
  accountId: string;
  accountName: string;
  categoryId: string | null;
  categoryName: string | null;
  status: TransactionStatus;
  isTransfer: boolean;
  isInvestment: boolean;
  isGoalContribution: boolean;
  isRefund: boolean;
}

export interface AnalyticsTotals {
  income: number;
  expenses: number;
  net: number;
  investments: number;
  redemptions: number;
  goals: number;
  refunds: number;
  savingsRate: number;
  openingBalance: number;
  closingBalance: number;
}

export interface AnalyticsSeries {
  labels: string[];
  income: number[];
  expenses: number[];
  net: number[];
  investments: number[];
  goals: number[];
}

export interface AnalyticsDTO {
  query: AnalyticsQuery;
  totals: AnalyticsTotals;
  series: AnalyticsSeries;
  transactions: TransactionSummary[];
  comparison?: {
    startDate: string;
    endDate: string;
    totals: AnalyticsTotals;
    series: AnalyticsSeries;
  };
}

export interface CategoryBreakdown {
  label: string;
  value: number;
  percentage: number;
}

export interface AccountBreakdown {
  label: string;
  value: number;
  percentage: number;
}

export interface ReportRankingRow {
  label: string;
  value: number;
  transactionCount: number;
  transactionIds: string[];
  categoryId?: string;
}

export interface ReportMonthlyCategory {
  month: string;
  categories: ReportRankingRow[];
}

export interface ReportsAnalyticsDTO {
  categories: ReportRankingRow[];
  establishments: ReportRankingRow[];
  weekdays: ReportRankingRow[];
  dailyRhythm: ReportRankingRow[];
  monthlyCategories: ReportMonthlyCategory[];
}

export interface BalanceSeriesPoint {
  label: string;
  value: number;
}

export interface AccountAnalyticsSeries {
  accountId: string;
  accountName: string;
  openingBalance: number;
  closingBalance: number;
  income: number;
  expenses: number;
  transfersIn: number;
  transfersOut: number;
  balanceSeries: BalanceSeriesPoint[];
  categories: CategoryBreakdown[];
}

export interface AccountsAnalyticsDTO {
  accounts: AccountAnalyticsSeries[];
  consolidated: AccountAnalyticsSeries;
}
