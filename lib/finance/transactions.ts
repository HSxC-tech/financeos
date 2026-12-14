import { Direction, Prisma, ReviewStatus, TransactionType } from "@prisma/client";
import { toMoneyDecimal } from "@/lib/finance/canonical-money";
import { getCompetenceMonth, normalizeDescription } from "@/lib/finance/normalizer";

export type CreateLedgerTransactionInput = {
  userId: string;
  accountId: string;
  categoryId?: string | null;
  type: TransactionType;
  direction: Direction;
  amount: number;
  date: Date;
  description: string;
  source: string;
  importBatchId?: string;
  externalId?: string;
  confidenceScore?: number;
  reviewStatus?: ReviewStatus;
  notes?: string | null;
  history?: string | null;
  rawDescription?: string | null;
  rawHistory?: string | null;
  displayDescription?: string | null;
  balanceAfter?: number | null;
  rawPayload?: Prisma.InputJsonValue;
  transferGroupId?: string;
  merchantId?: string;
  merchantName?: string;
  debtAccountId?: string;
  principalAmount?: Prisma.Decimal;
  financialChargeAmount?: Prisma.Decimal;
};

export async function createLedgerTransaction(tx: Prisma.TransactionClient, input: CreateLedgerTransactionInput) {
  const normalizedAmount = toMoneyDecimal(Math.abs(input.amount));
  const transaction = await tx.transaction.create({
    data: {
      userId: input.userId,
      accountId: input.accountId,
      categoryId: input.categoryId || undefined,
      type: input.type,
      direction: input.direction,
      amount: normalizedAmount,
      date: input.date,
      competenceMonth: getCompetenceMonth(input.date),
      description: input.description,
      history: input.history,
      rawDescription: input.rawDescription,
      rawHistory: input.rawHistory,
      displayDescription: input.displayDescription,
      balanceAfter: input.balanceAfter,
      rawPayload: input.rawPayload,
      normalizedDescription: normalizeDescription(input.description),
      merchantId: input.merchantId,
      merchantName: input.merchantName,
      source: input.source,
      importBatchId: input.importBatchId,
      externalId: input.externalId,
      confidenceScore: input.confidenceScore,
      reviewStatus: input.reviewStatus || ReviewStatus.NEEDS_REVIEW,
      notes: input.notes,
      debtAccountId: input.debtAccountId,
      principalAmount: input.principalAmount,
      financialChargeAmount: input.financialChargeAmount,
      isInvestment: input.type === TransactionType.INVESTMENT,
      isTransfer: input.type === TransactionType.TRANSFER,
      transferGroupId: input.transferGroupId,
    },
  });

  const balanceDelta = getBalanceDelta(input.direction, normalizedAmount);
  if (!balanceDelta.isZero()) {
    await tx.account.update({
      where: { id: input.accountId },
      data: { currentBalance: { increment: balanceDelta } },
    });
  }

  return transaction;
}

export function getDirectionFromAmount(amount: number): Direction {
  if (amount > 0) return Direction.IN;
  if (amount < 0) return Direction.OUT;
  return Direction.NEUTRAL;
}

export function getDefaultTypeFromDirection(direction: Direction): TransactionType {
  return direction === Direction.IN ? TransactionType.INCOME : TransactionType.EXPENSE;
}

export function getBalanceDelta(direction: Direction, amount: Prisma.Decimal | number | string): Prisma.Decimal {
  const normalizedAmount = toMoneyDecimal(amount);

  if (direction === Direction.IN) return normalizedAmount;
  if (direction === Direction.OUT) return normalizedAmount.negated();
  return new Prisma.Decimal(0);
}
