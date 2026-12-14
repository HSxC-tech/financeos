import {
  CategorizationSource,
  Direction,
  Prisma,
  PrismaClient,
  ReviewStatus,
  TransactionStatus,
  TransactionType,
} from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { toMoneyDecimal } from "@/lib/finance/canonical-money";
import { createLedgerTransaction, getBalanceDelta } from "@/lib/finance/transactions";
import { getCompetenceMonth, normalizeDescription } from "@/lib/finance/normalizer";
import { auditLogWithClient } from "@/lib/security/audit";
import { resolveAccountScope } from "@/lib/finance/account-scope";
import { createMerchantService } from "@/lib/application/merchants/merchant-service";

export class LedgerMutationServiceError extends Error {
  constructor(message = "Recurso nao encontrado.") {
    super(message);
    this.name = "LedgerMutationServiceError";
  }
}

export type CreateLedgerMutationInput = {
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
  idempotencyKey?: string;
};

export type UpdateLedgerMutationInput = {
  userId: string;
  transactionId: string;
  accountId?: string;
  categoryId?: string | null;
  type?: TransactionType;
  direction?: Direction;
  amount?: number;
  date?: Date;
  description?: string;
  reviewStatus?: ReviewStatus;
  categorizationSource?: CategorizationSource;
  notes?: string | null;
};

export type SoftDeleteLedgerMutationInput = {
  userId: string;
  transactionId: string;
};

export function createLedgerMutationService(client: PrismaClient = prisma) {
  return {
    createTransaction: async (input: CreateLedgerMutationInput) => {
      if (!input.idempotencyKey) {
        return client.$transaction((tx) => createTransactionInTx(tx, input));
      }

      try {
        return await client.$transaction((tx) => createTransactionInTx(tx, input));
      } catch (error) {
        if (isUniqueConstraintError(error)) {
          for (let attempt = 0; attempt < 5; attempt++) {
            const replay = await findIdempotentReplay(client, input.userId, input.idempotencyKey);
            if (replay) return replay;
            await new Promise((resolve) => setTimeout(resolve, 50));
          }
        }

        throw error;
      }
    },
    updateTransaction: (input: UpdateLedgerMutationInput) =>
      client.$transaction((tx) => updateTransactionInTx(tx, input)),
    softDeleteTransaction: (input: SoftDeleteLedgerMutationInput) =>
      client.$transaction((tx) => softDeleteTransactionInTx(tx, input)),
  };
}

export async function createTransactionInTx(tx: Prisma.TransactionClient, input: CreateLedgerMutationInput) {
  if (input.idempotencyKey) {
    const existing = await findIdempotentReplay(tx, input.userId, input.idempotencyKey);
    if (existing) return existing;
  }

  await requireOwnedAccount(tx, input.userId, input.accountId);
  await requireOwnedCategory(tx, input.userId, input.categoryId);

  const merchantService = createMerchantService(tx as unknown as PrismaClient);
  const merchantRes = await merchantService.resolveMerchant({ userId: input.userId }, input.description);

  const transaction = await createLedgerTransaction(tx, {
    ...input,
    merchantId: merchantRes.merchantId || undefined,
    merchantName: merchantRes.merchantId ? merchantRes.displayName : undefined,
  });

  await auditLogWithClient(tx, {
      userId: input.userId,
      entityType: "transaction",
      entityId: transaction.id,
      action: "create",
      afterJson: transaction,
      source: input.source,
    });

    if (input.idempotencyKey) {
      await tx.idempotencyKey.create({
        data: {
          userId: input.userId,
          key: input.idempotencyKey,
          transactionId: transaction.id,
          source: input.source,
        },
      });
    }

    return transaction;
}

export async function updateTransactionInTx(tx: Prisma.TransactionClient, input: UpdateLedgerMutationInput) {
  const current = await requireOwnedTransaction(tx, input.userId, input.transactionId);
  const nextAccountId = input.accountId ?? current.accountId;
  const nextCategoryId = input.categoryId === undefined ? current.categoryId : input.categoryId;

  await requireOwnedAccount(tx, input.userId, nextAccountId);
  await requireOwnedCategory(tx, input.userId, nextCategoryId);

  const nextAmount = input.amount === undefined ? current.amount : toMoneyDecimal(Math.abs(input.amount));
  const nextDirection = input.direction ?? current.direction;
  const nextType = input.type ?? current.type;
  const nextDate = input.date ?? current.date;
  const nextDescription = input.description ?? current.description;
  const nextReviewStatus = input.reviewStatus ?? current.reviewStatus;
  const nextNotes = input.notes === undefined ? current.notes : input.notes;

  const updated = await tx.transaction.update({
    where: { id: current.id },
    data: {
      accountId: nextAccountId,
      categoryId: nextCategoryId || undefined,
      type: nextType,
      direction: nextDirection,
      amount: nextAmount,
      date: nextDate,
      competenceMonth: getCompetenceMonth(nextDate),
      description: nextDescription,
      displayDescription: input.description !== undefined ? input.description : current.displayDescription,
      normalizedDescription: normalizeDescription(nextDescription),
      reviewStatus: nextReviewStatus,
      categorizationSource:
        input.categorizationSource ??
        (input.categoryId !== undefined ? CategorizationSource.HUMAN : current.categorizationSource),
      notes: nextNotes,
      isInvestment: nextType === TransactionType.INVESTMENT,
      isTransfer: nextType === TransactionType.TRANSFER,
      isGoalContribution: nextType === TransactionType.GOAL_CONTRIBUTION,
      isRefund: nextType === TransactionType.REFUND,
    },
  });

  await rebalanceAccountsForMutation(tx, {
    previousAccountId: current.accountId,
    nextAccountId,
    previousDelta: getBalanceDelta(current.direction, current.amount),
    nextDelta: getBalanceDelta(nextDirection, nextAmount),
  });

  await auditLogWithClient(tx, {
    userId: input.userId,
    entityType: "transaction",
    entityId: updated.id,
    action: "update",
    beforeJson: current,
    afterJson: updated,
    source: updated.source,
  });

  return updated;
}

export async function softDeleteTransactionInTx(tx: Prisma.TransactionClient, input: SoftDeleteLedgerMutationInput) {
  const current = await requireOwnedTransaction(tx, input.userId, input.transactionId);
  const deletedAt = new Date();

  const updated = await tx.transaction.update({
    where: { id: current.id },
    data: {
      deletedAt,
      status: TransactionStatus.DELETED,
    },
  });

  await applyAccountBalanceDelta(tx, current.accountId, getBalanceDelta(current.direction, current.amount).negated());

  await auditLogWithClient(tx, {
    userId: input.userId,
    entityType: "transaction",
    entityId: updated.id,
    action: "soft_delete",
    beforeJson: current,
    afterJson: updated,
    source: updated.source,
  });

  return updated;
}

async function requireOwnedAccount(tx: Prisma.TransactionClient, userId: string, accountId: string) {
  const owned = await tx.account.findFirst({
    where: { id: accountId, userId, deletedAt: null },
    select: { id: true },
  });
  if (owned) return owned;

  try {
    const validIds = await resolveAccountScope(tx as unknown as PrismaClient, { userId, accountIds: [accountId] }, "write");
    if (validIds.length === 1) return { id: validIds[0] };
  } catch {
    throw new LedgerMutationServiceError();
  }
  throw new LedgerMutationServiceError();
}

async function requireOwnedCategory(tx: Prisma.TransactionClient, userId: string, categoryId?: string | null) {
  if (!categoryId) return null;

  const category = await tx.category.findFirst({
    where: { id: categoryId, userId },
    select: { id: true },
  });

  if (!category) {
    throw new LedgerMutationServiceError();
  }

  return category;
}

async function requireOwnedTransaction(tx: Prisma.TransactionClient, userId: string, transactionId: string) {
  const transaction = await tx.transaction.findFirst({
    where: { id: transactionId, userId, deletedAt: null },
  });

  if (!transaction) {
    throw new LedgerMutationServiceError();
  }

  return transaction;
}

async function findIdempotentReplay(tx: Prisma.TransactionClient, userId: string, key: string) {
  const record = await tx.idempotencyKey.findUnique({
    where: { userId_key: { userId, key } },
  });

  if (!record) return null;

  return tx.transaction.findFirst({
    where: { id: record.transactionId, userId },
  });
}

async function rebalanceAccountsForMutation(
  tx: Prisma.TransactionClient,
  input: {
    previousAccountId: string;
    nextAccountId: string;
    previousDelta: Prisma.Decimal;
    nextDelta: Prisma.Decimal;
  },
) {
  if (input.previousAccountId === input.nextAccountId) {
    const adjustment = input.nextDelta.minus(input.previousDelta);
    await applyAccountBalanceDelta(tx, input.nextAccountId, adjustment);
    return;
  }

  await applyAccountBalanceDelta(tx, input.previousAccountId, input.previousDelta.negated());
  await applyAccountBalanceDelta(tx, input.nextAccountId, input.nextDelta);
}

async function applyAccountBalanceDelta(tx: Prisma.TransactionClient, accountId: string, delta: Prisma.Decimal) {
  if (delta.isZero()) return;

  await tx.account.update({
    where: { id: accountId },
    data: { currentBalance: { increment: delta } },
  });
}

function isUniqueConstraintError(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}
