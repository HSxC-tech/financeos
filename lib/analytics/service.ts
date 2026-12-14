import { PrismaClient, TransactionType, Direction } from "@prisma/client";
import { Prisma } from "@prisma/client";
import { AnalyticsQuery, AnalyticsDTO, TransactionSummary, CategoryBreakdown, AccountBreakdown, AccountsAnalyticsDTO, ReportsAnalyticsDTO } from "./types";
import { calculateAccountAnalytics, calculateAnalyticsTotals, calculateAnalyticsSeries } from "./calculations";
import { resolveComparisonPeriod } from "./analytics-filters";
import { buildReportsAnalytics } from "./reporting";
import { moneyToView } from "../finance/money-aggregate";

export class AnalyticsScopeError extends Error {
  constructor(message = "Recurso nao encontrado.") {
    super(message);
    this.name = "AnalyticsScopeError";
  }
}

export class AnalyticsService {
  private readonly prisma: PrismaClient;

  private readonly transactionSummarySelect = {
    id: true,
    date: true,
    type: true,
    direction: true,
    amount: true,
    accountId: true,
    categoryId: true,
    status: true,
    isTransfer: true,
    isInvestment: true,
    isGoalContribution: true,
    isRefund: true,
    financialChargeAmount: true,
    account: { select: { id: true, name: true } },
    category: { select: { id: true, name: true } },
  } satisfies Prisma.TransactionSelect;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  async analyze(query: AnalyticsQuery): Promise<AnalyticsDTO> {
    const startDate = new Date(query.startDate);
    const endDate = new Date(query.endDate);
    endDate.setUTCHours(23, 59, 59, 999);

    const transactions = await this.prisma.transaction.findMany({
      where: this.buildTransactionWhere(query, startDate, endDate),
      select: this.transactionSummarySelect,
      orderBy: {
        date: "asc",
      },
    });

    const openingBalance = await this.calculateOpeningBalance(query, startDate);

    const totals = calculateAnalyticsTotals(transactions, openingBalance);

    const series = calculateAnalyticsSeries(transactions, query.granularity, startDate, endDate);
    let comparison: AnalyticsDTO["comparison"];
    if (query.compareWith) {
      const comparisonPeriod = resolveComparisonPeriod(query.compareWith, query.startDate, query.endDate);
      const comparisonQuery = {
        ...query,
        startDate: comparisonPeriod.startDate,
        endDate: comparisonPeriod.endDate,
        compareWith: undefined,
      };
      const comparisonStart = new Date(`${comparisonPeriod.startDate}T00:00:00.000Z`);
      const comparisonEnd = new Date(`${comparisonPeriod.endDate}T23:59:59.999Z`);
      const comparisonTransactions = await this.prisma.transaction.findMany({
        where: this.buildTransactionWhere(comparisonQuery, comparisonStart, comparisonEnd),
        select: {
          date: true,
          type: true,
          direction: true,
          amount: true,
          isTransfer: true,
          isInvestment: true,
          isGoalContribution: true,
          isRefund: true,
        },
        orderBy: { date: "asc" },
      });
      const comparisonOpening = await this.calculateOpeningBalance(comparisonQuery, comparisonStart);
      comparison = {
        ...comparisonPeriod,
        totals: calculateAnalyticsTotals(comparisonTransactions, comparisonOpening),
        series: calculateAnalyticsSeries(
          comparisonTransactions,
          query.granularity,
          comparisonStart,
          comparisonEnd,
        ),
      };
    }

    const transactionSummaries: TransactionSummary[] = transactions.map((t) => ({
      id: t.id,
      date: t.date.toISOString(),
      type: t.type,
      direction: t.direction,
      amount: Number(t.amount),
      accountId: t.accountId,
      accountName: t.account?.name || "",
      categoryId: t.categoryId,
      categoryName: t.category?.name || null,
      status: t.status,
      isTransfer: t.isTransfer || false,
      isInvestment: t.type === TransactionType.INVESTMENT || t.isInvestment || false,
      isGoalContribution: t.type === TransactionType.GOAL_CONTRIBUTION || t.isGoalContribution || false,
      isRefund: t.type === TransactionType.REFUND || t.isRefund || false,
    }));

    return {
      query,
      totals,
      series,
      transactions: transactionSummaries,
      comparison,
    };
  }

  private buildTransactionWhere(query: AnalyticsQuery, startDate: Date, endDate: Date): Prisma.TransactionWhereInput {
    const where: Prisma.TransactionWhereInput = {
      userId: query.userId,
      date: {
        gte: startDate,
        lte: endDate,
      },
      status: query.status ?? "CONFIRMED",
      deletedAt: null,
    };

    if (query.accountIds && query.accountIds.length > 0) {
      where.accountId = { in: query.accountIds };
    }

    if (query.categoryIds && query.categoryIds.length > 0) {
      where.categoryId = { in: query.categoryIds };
    }

    return where;
  }

  private async calculateOpeningBalance(query: AnalyticsQuery, startDate: Date): Promise<number> {
    const where: Prisma.TransactionWhereInput = {
      userId: query.userId,
      date: {
        lt: startDate,
      },
      status: query.status ?? "CONFIRMED",
      deletedAt: null,
    };

    if (query.accountIds && query.accountIds.length > 0) {
      where.accountId = { in: query.accountIds };
    }

    const transactions = await this.prisma.transaction.findMany({
      where,
      select: { amount: true, direction: true },
    });

    let balance = new Prisma.Decimal(0);
    for (const t of transactions) {
      const amount = new Prisma.Decimal(t.amount);
      if (t.direction === Direction.IN) {
        balance = balance.plus(amount);
      } else {
        balance = balance.minus(amount);
      }
    }

    return moneyToView(balance);
  }

  async getCategoryBreakdown(query: AnalyticsQuery): Promise<CategoryBreakdown[]> {
    const startDate = new Date(query.startDate);
    const endDate = new Date(query.endDate);
    endDate.setUTCHours(23, 59, 59, 999);

    const transactions = await this.prisma.transaction.findMany({
      where: this.buildTransactionWhere(query, startDate, endDate),
      select: {
        amount: true,
        direction: true,
        type: true,
        isTransfer: true,
        categoryId: true,
        category: { select: { id: true, name: true } },
      },
    });

    const filteredTransactions = transactions.filter(
      (t) =>
        t.direction === Direction.OUT &&
        t.type === TransactionType.EXPENSE &&
        !t.isTransfer
    );

    const grouped = new Map<string, { label: string; value: Prisma.Decimal }>();

    for (const transaction of filteredTransactions) {
      const key = transaction.categoryId ?? "uncategorized";
      const current = grouped.get(key) ?? {
        label: transaction.category?.name ?? "Sem categoria",
        value: new Prisma.Decimal(0),
      };
      grouped.set(key, {
        label: current.label,
        value: current.value.plus(new Prisma.Decimal(transaction.amount)),
      });
    }

    let total = new Prisma.Decimal(0);
    for (const item of grouped.values()) {
      total = total.plus(item.value);
    }

    const breakdown: CategoryBreakdown[] = Array.from(grouped.values())
      .map((item) => {
        return {
          label: item.label,
          value: moneyToView(item.value),
          percentage: total.isZero() ? 0 : item.value.dividedBy(total).times(100).toNumber(),
        };
      })
      .sort((a, b) => {
        if (b.value !== a.value) {
          return b.value - a.value;
        }
        return a.label.localeCompare(b.label, "pt-BR");
      });

    return breakdown;
  }

  async getAccountBreakdown(query: AnalyticsQuery): Promise<AccountBreakdown[]> {
    const startDate = new Date(query.startDate);
    const endDate = new Date(query.endDate);
    endDate.setUTCHours(23, 59, 59, 999);

    const transactions = await this.prisma.transaction.findMany({
      where: this.buildTransactionWhere(query, startDate, endDate),
      select: { amount: true, accountId: true },
    });

    const grouped = new Map<string, Prisma.Decimal>();

    for (const t of transactions) {
      const key = t.accountId;
      const current = grouped.get(key) ?? new Prisma.Decimal(0);
      grouped.set(key, current.plus(new Prisma.Decimal(t.amount)));
    }

    let total = new Prisma.Decimal(0);
    for (const val of grouped.values()) {
      total = total.plus(val);
    }

    const breakdown: AccountBreakdown[] = Array.from(grouped.entries())
      .map(([accountId, value]) => ({
        label: accountId,
        value: moneyToView(value),
        percentage: total.isZero() ? 0 : value.dividedBy(total).times(100).toNumber(),
      }))
      .sort((a, b) => b.value - a.value);

    return breakdown;
  }

  async getReportsAnalytics(query: AnalyticsQuery): Promise<ReportsAnalyticsDTO> {
    const startDate = new Date(`${query.startDate}T00:00:00.000Z`);
    const endDate = new Date(`${query.endDate}T23:59:59.999Z`);
    const transactions = await this.prisma.transaction.findMany({
      where: this.buildTransactionWhere(query, startDate, endDate),
      select: {
        id: true, date: true, amount: true, categoryId: true, description: true, displayDescription: true,
        direction: true, type: true, isTransfer: true, category: { select: { name: true } },
      },
    });
    return buildReportsAnalytics(transactions);
  }

  async getAccountsAnalytics(query: AnalyticsQuery): Promise<AccountsAnalyticsDTO> {
    const startDate = new Date(query.startDate);
    const endDate = new Date(query.endDate);
    endDate.setUTCHours(23, 59, 59, 999);
    const requestedIds = [...new Set(query.accountIds ?? [])];
    const accounts = await this.prisma.account.findMany({
      where: {
        userId: query.userId,
        deletedAt: null,
        ...(requestedIds.length ? { id: { in: requestedIds } } : {}),
      },
      select: { id: true, name: true, initialBalance: true },
      orderBy: { name: "asc" },
    });

    if (requestedIds.length && accounts.length !== requestedIds.length) {
      throw new AnalyticsScopeError();
    }

    const accountIds = accounts.map((account) => account.id);
    if (accountIds.length === 0) {
      return calculateAccountAnalytics({ accounts: [], openingTransactions: [], periodTransactions: [], startDate, endDate });
    }

    const [openingTransactions, periodTransactions] = await Promise.all([
      this.prisma.transaction.findMany({
        where: {
          userId: query.userId,
          accountId: { in: accountIds },
          date: { lt: startDate },
          status: query.status ?? "CONFIRMED",
          deletedAt: null,
        },
        select: {
          accountId: true, date: true, direction: true, type: true, amount: true,
          isTransfer: true, categoryId: true,
          category: { select: { name: true } },
        },
      }),
      this.prisma.transaction.findMany({
        where: this.buildTransactionWhere({ ...query, accountIds }, startDate, endDate),
        select: {
          accountId: true, date: true, direction: true, type: true, amount: true,
          isTransfer: true, categoryId: true,
          category: { select: { name: true } },
        },
        orderBy: { date: "asc" },
      }),
    ]);

    const toAnalyticTransaction = (transaction: (typeof periodTransactions)[number]) => ({
      accountId: transaction.accountId,
      date: transaction.date,
      direction: transaction.direction,
      type: transaction.type,
      amount: transaction.amount,
      isTransfer: transaction.isTransfer,
      categoryId: transaction.categoryId,
      categoryName: transaction.category?.name ?? null,
    });

    return calculateAccountAnalytics({
      accounts,
      openingTransactions: openingTransactions.map(toAnalyticTransaction),
      periodTransactions: periodTransactions.map(toAnalyticTransaction),
      startDate,
      endDate,
    });
  }

}
