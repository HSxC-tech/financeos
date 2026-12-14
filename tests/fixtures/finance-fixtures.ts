import { Direction, TransactionStatus, TransactionType } from "@prisma/client";

export const fixtureMonth = "2026-06";

export const fixtureTransactions = [
  {
    type: TransactionType.INCOME,
    direction: Direction.IN,
    amount: "5000.00",
    status: TransactionStatus.CONFIRMED,
  },
  {
    type: TransactionType.EXPENSE,
    direction: Direction.OUT,
    amount: "1200.50",
    status: TransactionStatus.CONFIRMED,
  },
  {
    type: TransactionType.TRANSFER,
    direction: Direction.OUT,
    amount: "750.00",
    status: TransactionStatus.CONFIRMED,
    isTransfer: true,
  },
  {
    type: TransactionType.INVESTMENT,
    direction: Direction.OUT,
    amount: "900.00",
    status: TransactionStatus.CONFIRMED,
    isInvestment: true,
  },
  {
    type: TransactionType.GOAL_CONTRIBUTION,
    direction: Direction.OUT,
    amount: "400.00",
    status: TransactionStatus.CONFIRMED,
    isGoalContribution: true,
  },
  {
    type: TransactionType.EXPENSE,
    direction: Direction.OUT,
    amount: "99.90",
    status: TransactionStatus.PENDING,
  },
];

export const fixtureCsv = `date,description,amount
2026-06-05,PIX UBER,-25.50
06/06/2026,PIX CLIENTE,"150,00"`;
