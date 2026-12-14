import { TransactionType, Direction, TransactionStatus } from "@prisma/client";
import { toNumber } from "./money";

type TransactionLike = {
  type: TransactionType;
  direction: Direction;
  amount: unknown;
  status: TransactionStatus;
  isTransfer?: boolean;
  isInvestment?: boolean;
  isGoalContribution?: boolean;
  isRefund?: boolean;
};

export function calculateMonthlySummary(transactions: TransactionLike[]) {
  const confirmed = transactions.filter((t) => t.status === TransactionStatus.CONFIRMED);

  const income = sum(confirmed.filter((t) => t.type === TransactionType.INCOME && t.direction === Direction.IN));

  const realExpenses = sum(
    confirmed.filter(
      (t) =>
        t.direction === Direction.OUT &&
        t.type === TransactionType.EXPENSE &&
        !t.isTransfer &&
        !t.isInvestment &&
        !t.isGoalContribution
    )
  );

  const investments = sum(confirmed.filter((t) => t.direction === Direction.OUT && (t.type === TransactionType.INVESTMENT || t.isInvestment)));
  const redemptions = sum(confirmed.filter((t) => t.direction === Direction.IN && t.type === TransactionType.REDEMPTION));
  const goals = sum(
    confirmed.filter((t) => t.direction === Direction.OUT && (t.type === TransactionType.GOAL_CONTRIBUTION || t.isGoalContribution))
  );
  const refunds = sum(confirmed.filter((t) => t.direction === Direction.IN && (t.type === TransactionType.REFUND || t.isRefund)));
  const net = income - realExpenses - investments - goals + refunds + redemptions;
  const savingsRate = income > 0 ? (investments + goals) / income : 0;

  return {
    income,
    realExpenses,
    investments,
    redemptions,
    goals,
    refunds,
    net,
    savingsRate,
  };
}

export function sum(items: { amount: unknown }[]) {
  return items.reduce((acc, item) => acc + toNumber(item.amount), 0);
}
