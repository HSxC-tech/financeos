import { TransactionType, Direction } from "@prisma/client";
import { Prisma } from "@prisma/client";
import { AnalyticsTotals, AnalyticsSeries } from "./types";
import type { AccountsAnalyticsDTO, AccountAnalyticsSeries, CategoryBreakdown } from "./types";
import { moneyToView } from "../finance/money-aggregate";

type AccountAnalyticsSeed = {
  id: string;
  name: string;
  initialBalance: Prisma.Decimal | number;
};

type AccountAnalyticsTransaction = {
  accountId: string;
  date: Date;
  direction: Direction;
  type: TransactionType;
  amount: Prisma.Decimal | number;
  isTransfer?: boolean;
  categoryId: string | null;
  categoryName: string | null;
};

export function calculateAccountAnalytics(input: {
  accounts: AccountAnalyticsSeed[];
  openingTransactions: AccountAnalyticsTransaction[];
  periodTransactions: AccountAnalyticsTransaction[];
  startDate: Date;
  endDate: Date;
}): AccountsAnalyticsDTO {
  const labels = dailyLabels(input.startDate, input.endDate);
  const openingByAccount = new Map(
    input.accounts.map((account) => [account.id, new Prisma.Decimal(account.initialBalance)]),
  );

  for (const transaction of input.openingTransactions) {
    const opening = openingByAccount.get(transaction.accountId);
    if (opening) openingByAccount.set(transaction.accountId, opening.plus(balanceDelta(transaction)));
  }

  const accounts = input.accounts.map((account) => {
    const openingBalance = openingByAccount.get(account.id) ?? new Prisma.Decimal(0);
    const transactions = input.periodTransactions.filter((transaction) => transaction.accountId === account.id);
    return buildAccountSeries(account.id, account.name, openingBalance, transactions, labels);
  });

  return {
    accounts,
    consolidated: consolidateAccountSeries(accounts, labels),
  };
}

function buildAccountSeries(
  accountId: string,
  accountName: string,
  openingBalance: Prisma.Decimal,
  transactions: AccountAnalyticsTransaction[],
  labels: string[],
): AccountAnalyticsSeries {
  let balance = openingBalance;
  let income = new Prisma.Decimal(0);
  let expenses = new Prisma.Decimal(0);
  let transfersIn = new Prisma.Decimal(0);
  let transfersOut = new Prisma.Decimal(0);
  const categoryTotals = new Map<string, { label: string; value: Prisma.Decimal }>();
  const transactionsByDay = new Map<string, AccountAnalyticsTransaction[]>();

  for (const transaction of transactions) {
    const key = transaction.date.toISOString().slice(0, 10);
    transactionsByDay.set(key, [...(transactionsByDay.get(key) ?? []), transaction]);
    const amount = new Prisma.Decimal(transaction.amount);
    const isTransfer = transaction.isTransfer || transaction.type === TransactionType.TRANSFER;

    if (isTransfer) {
      if (transaction.direction === Direction.IN) transfersIn = transfersIn.plus(amount);
      if (transaction.direction === Direction.OUT) transfersOut = transfersOut.plus(amount);
      continue;
    }

    if (transaction.direction === Direction.IN && transaction.type === TransactionType.INCOME) {
      income = income.plus(amount);
    }
    if (transaction.direction === Direction.OUT && transaction.type === TransactionType.EXPENSE) {
      expenses = expenses.plus(amount);
      const key = transaction.categoryId ?? "uncategorized";
      const current = categoryTotals.get(key) ?? {
        label: transaction.categoryName ?? "Sem categoria",
        value: new Prisma.Decimal(0),
      };
      categoryTotals.set(key, { ...current, value: current.value.plus(amount) });
    }
  }

  const balanceSeries = labels.map((label) => {
    for (const transaction of transactionsByDay.get(label) ?? []) {
      balance = balance.plus(balanceDelta(transaction));
    }
    return { label, value: moneyToView(balance) };
  });

  return {
    accountId,
    accountName,
    openingBalance: moneyToView(openingBalance),
    closingBalance: moneyToView(balance),
    income: moneyToView(income),
    expenses: moneyToView(expenses),
    transfersIn: moneyToView(transfersIn),
    transfersOut: moneyToView(transfersOut),
    balanceSeries,
    categories: categoryBreakdown(categoryTotals),
  };
}

function consolidateAccountSeries(accounts: AccountAnalyticsSeries[], labels: string[]): AccountAnalyticsSeries {
  const categoryTotals = new Map<string, { label: string; value: Prisma.Decimal }>();
  for (const account of accounts) {
    for (const category of account.categories) {
      const current = categoryTotals.get(category.label) ?? { label: category.label, value: new Prisma.Decimal(0) };
      categoryTotals.set(category.label, { ...current, value: current.value.plus(category.value) });
    }
  }

  return {
    accountId: "all",
    accountName: "Todas as contas",
    openingBalance: sumNumbers(accounts.map((account) => account.openingBalance)),
    closingBalance: sumNumbers(accounts.map((account) => account.closingBalance)),
    income: sumNumbers(accounts.map((account) => account.income)),
    expenses: sumNumbers(accounts.map((account) => account.expenses)),
    transfersIn: sumNumbers(accounts.map((account) => account.transfersIn)),
    transfersOut: sumNumbers(accounts.map((account) => account.transfersOut)),
    balanceSeries: labels.map((label, index) => ({
      label,
      value: sumNumbers(accounts.map((account) => account.balanceSeries[index]?.value ?? 0)),
    })),
    categories: categoryBreakdown(categoryTotals),
  };
}

function categoryBreakdown(
  values: Map<string, { label: string; value: Prisma.Decimal }>,
): CategoryBreakdown[] {
  const total = [...values.values()].reduce((sum, item) => sum.plus(item.value), new Prisma.Decimal(0));
  return [...values.values()]
    .map((item) => ({
      label: item.label,
      value: moneyToView(item.value),
      percentage: total.isZero() ? 0 : item.value.dividedBy(total).times(100).toNumber(),
    }))
    .sort((a, b) => b.value - a.value);
}

function balanceDelta(transaction: Pick<AccountAnalyticsTransaction, "direction" | "amount">) {
  const amount = new Prisma.Decimal(transaction.amount);
  if (transaction.direction === Direction.IN) return amount;
  if (transaction.direction === Direction.OUT) return amount.negated();
  return new Prisma.Decimal(0);
}

function dailyLabels(startDate: Date, endDate: Date) {
  const labels: string[] = [];
  const current = new Date(Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), startDate.getUTCDate()));
  const end = Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth(), endDate.getUTCDate());
  while (current.getTime() <= end) {
    labels.push(current.toISOString().slice(0, 10));
    current.setUTCDate(current.getUTCDate() + 1);
  }
  return labels;
}

function sumNumbers(values: number[]) {
  return values.reduce((sum, value) => sum.plus(new Prisma.Decimal(value)), new Prisma.Decimal(0)).toNumber();
}

export function calculateAnalyticsTotals(
  transactions: Array<{ direction: Direction; type: TransactionType; amount: Prisma.Decimal | number; isTransfer?: boolean }>,
  openingBalance: number
): AnalyticsTotals {
  let income = new Prisma.Decimal(0);
  let expenses = new Prisma.Decimal(0);
  let investments = new Prisma.Decimal(0);
  const redemptions = new Prisma.Decimal(0);
  let goals = new Prisma.Decimal(0);
  let refunds = new Prisma.Decimal(0);

  for (const t of transactions) {
    const amount = new Prisma.Decimal(t.amount);
    const isTransfer = t.isTransfer || false;

    if (isTransfer) {
      continue;
    }

    if (t.direction === Direction.IN) {
      if (t.type === TransactionType.INCOME) {
        income = income.plus(amount);
      } else if (t.type === TransactionType.REDEMPTION || t.type === TransactionType.REFUND) {
        refunds = refunds.plus(amount);
      }
    } else if (t.direction === Direction.OUT) {
      if (t.type === TransactionType.EXPENSE) {
        expenses = expenses.plus(amount);
      } else if (t.type === TransactionType.DEBT_PAYMENT) {
        const financialCharge = (t as { financialChargeAmount?: Prisma.Decimal | number }).financialChargeAmount
          ? new Prisma.Decimal((t as { financialChargeAmount?: Prisma.Decimal | number }).financialChargeAmount!)
          : new Prisma.Decimal(0);
        expenses = expenses.plus(financialCharge);
      } else if (t.type === TransactionType.INVESTMENT) {
        investments = investments.plus(amount);
      } else if (t.type === TransactionType.GOAL_CONTRIBUTION) {
        goals = goals.plus(amount);
      }
    }
  }

  const net = income.minus(expenses).minus(investments).minus(goals).plus(refunds).plus(redemptions);
  const savingsRate = income.greaterThan(0) ? investments.plus(goals).dividedBy(income).toNumber() : 0;

  let closingBalance = new Prisma.Decimal(openingBalance);
  for (const t of transactions) {
    const amount = new Prisma.Decimal(t.amount);
    if (t.direction === Direction.IN) {
      closingBalance = closingBalance.plus(amount);
    } else {
      closingBalance = closingBalance.minus(amount);
    }
  }

  return {
    income: moneyToView(income),
    expenses: moneyToView(expenses),
    net: moneyToView(net),
    investments: moneyToView(investments),
    redemptions: moneyToView(redemptions),
    goals: moneyToView(goals),
    refunds: moneyToView(refunds),
    savingsRate,
    openingBalance: moneyToView(openingBalance),
    closingBalance: moneyToView(closingBalance),
  };
}

export function calculateAnalyticsSeries(
  transactions: Array<{ date: Date; direction: Direction; type: TransactionType; amount: Prisma.Decimal | number; isTransfer?: boolean }>,
  granularity: "daily" | "monthly",
  startDate: Date,
  endDate: Date
): AnalyticsSeries {
  const data: Record<string, { income: Prisma.Decimal; expenses: Prisma.Decimal; investments: Prisma.Decimal; goals: Prisma.Decimal }> = {};

  const currentDate = new Date(startDate);
  while (currentDate <= endDate) {
    const key = granularity === "daily"
      ? currentDate.toISOString().split("T")[0]
      : `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, "0")}`;

    if (!data[key]) {
      data[key] = {
        income: new Prisma.Decimal(0),
        expenses: new Prisma.Decimal(0),
        investments: new Prisma.Decimal(0),
        goals: new Prisma.Decimal(0),
      };
    }

    if (granularity === "daily") {
      currentDate.setDate(currentDate.getDate() + 1);
    } else {
      currentDate.setMonth(currentDate.getMonth() + 1);
    }
  }

  for (const t of transactions) {
    const amount = new Prisma.Decimal(t.amount);
    const key = granularity === "daily"
      ? t.date.toISOString().split("T")[0]
      : `${t.date.getFullYear()}-${String(t.date.getMonth() + 1).padStart(2, "0")}`;

    if (data[key]) {
      if (t.direction === Direction.IN && t.type === TransactionType.INCOME) {
        data[key].income = data[key].income.plus(amount);
      } else if (t.direction === Direction.OUT && t.type === TransactionType.EXPENSE) {
        data[key].expenses = data[key].expenses.plus(amount);
      } else if (t.direction === Direction.OUT && t.type === TransactionType.INVESTMENT) {
        data[key].investments = data[key].investments.plus(amount);
      } else if (t.direction === Direction.OUT && t.type === TransactionType.GOAL_CONTRIBUTION) {
        data[key].goals = data[key].goals.plus(amount);
      }
    }
  }

  const labels = Object.keys(data).sort();
  const income = labels.map((label) => moneyToView(data[label].income));
  const expenses = labels.map((label) => moneyToView(data[label].expenses));
  const net = labels.map((label) => moneyToView(data[label].income.minus(data[label].expenses)));
  const investments = labels.map((label) => moneyToView(data[label].investments));
  const goals = labels.map((label) => moneyToView(data[label].goals));

  return {
    labels,
    income,
    expenses,
    net,
    investments,
    goals,
  };
}
