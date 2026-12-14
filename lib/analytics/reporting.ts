import { Direction, TransactionType, Prisma } from "@prisma/client";
import { ReportMonthlyCategory, ReportRankingRow, ReportsAnalyticsDTO } from "./types";
import { addMoney, moneyToView } from "../finance/money-aggregate";

export type ReportTransaction = {
  id: string;
  date: Date;
  amount: { toString(): string } | number;
  categoryId: string | null;
  category: { name: string } | null;
  merchantId?: string | null;
  merchantName?: string | null;
  merchant?: { name: string } | null;
  description: string;
  displayDescription: string | null;
  direction: Direction;
  type: TransactionType;
  isTransfer: boolean;
};

function rank(groups: Iterable<ReportRankingRow>, limit = 10): ReportRankingRow[] {
  const ordered = [...groups].sort((left, right) => right.value - left.value || left.label.localeCompare(right.label, "pt-BR"));
  if (ordered.length <= limit) return ordered;
  const remainder = ordered.slice(limit);
  const remainderTotal = addMoney(remainder.map((row) => row.value));
  return [...ordered.slice(0, limit), {
    label: "Outros",
    value: moneyToView(remainderTotal),
    transactionCount: remainder.reduce((sum, row) => sum + row.transactionCount, 0),
    transactionIds: remainder.flatMap((row) => row.transactionIds),
  }];
}

function groupBy(transactions: ReportTransaction[], getKey: (transaction: ReportTransaction) => { label: string; categoryId?: string }): Map<string, ReportRankingRow> {
  const groups = new Map<string, { label: string; valueDecimal: Prisma.Decimal; transactionCount: number; transactionIds: string[]; categoryId?: string }>();
  for (const transaction of transactions) {
    const { label, categoryId } = getKey(transaction);
    const current = groups.get(label) ?? { label, valueDecimal: new Prisma.Decimal(0), transactionCount: 0, transactionIds: [], categoryId };
    current.valueDecimal = current.valueDecimal.plus(new Prisma.Decimal(transaction.amount.toString()));
    current.transactionCount += 1;
    current.transactionIds.push(transaction.id);
    groups.set(label, current);
  }
  const result = new Map<string, ReportRankingRow>();
  for (const [key, item] of groups) {
    result.set(key, {
      label: item.label,
      value: moneyToView(item.valueDecimal),
      transactionCount: item.transactionCount,
      transactionIds: item.transactionIds,
      categoryId: item.categoryId,
    });
  }
  return result;
}

export function buildReportsAnalytics(transactions: ReportTransaction[]): ReportsAnalyticsDTO {
  const expenses = transactions.filter((transaction) => transaction.direction === Direction.OUT && transaction.type === TransactionType.EXPENSE && !transaction.isTransfer);
  const categories = groupBy(expenses, (transaction) => ({ label: transaction.category?.name ?? "Sem categoria", categoryId: transaction.categoryId ?? undefined }));
  const establishments = groupBy(expenses, (transaction) => ({
    label: transaction.merchant?.name || transaction.merchantName || transaction.displayDescription || transaction.description,
  }));
  const weekdays = groupBy(expenses, (transaction) => ({ label: new Intl.DateTimeFormat("pt-BR", { weekday: "long", timeZone: "UTC" }).format(transaction.date) }));
  const dailyRhythm = groupBy(expenses, (transaction) => ({ label: transaction.date.toISOString().slice(0, 10) }));
  const monthGroups = new Map<string, ReportTransaction[]>();
  for (const transaction of expenses) {
    const month = transaction.date.toISOString().slice(0, 7);
    monthGroups.set(month, [...(monthGroups.get(month) ?? []), transaction]);
  }
  const monthlyCategories: ReportMonthlyCategory[] = [...monthGroups.entries()]
    .map(([month, monthTransactions]) => ({ month, categories: rank(groupBy(monthTransactions, (transaction) => ({ label: transaction.category?.name ?? "Sem categoria", categoryId: transaction.categoryId ?? undefined })).values()) }))
    .sort((left, right) => left.month.localeCompare(right.month));

  return {
    categories: rank(categories.values()),
    establishments: rank(establishments.values()),
    weekdays: [...weekdays.values()].sort((left, right) => left.label.localeCompare(right.label, "pt-BR")),
    dailyRhythm: [...dailyRhythm.values()].sort((left, right) => left.label.localeCompare(right.label)),
    monthlyCategories,
  };
}
