import { randomUUID } from "node:crypto";
import {
  Direction,
  Prisma,
  PrismaClient,
  ReviewStatus,
  TransactionStatus,
  TransactionType,
} from "@prisma/client";

type FakeAccount = {
  id: string;
  userId: string;
  currentBalance: Prisma.Decimal;
  deletedAt: Date | null;
};

type FakeCategory = {
  id: string;
  userId: string;
};

type FakeTransaction = {
  id: string;
  userId: string;
  accountId: string;
  categoryId: string | null;
  type: TransactionType;
  direction: Direction;
  amount: Prisma.Decimal;
  currency: string;
  date: Date;
  competenceMonth: string;
  description: string;
  normalizedDescription: string | null;
  merchantName: string | null;
  paymentMethod: string | null;
  status: TransactionStatus;
  source: string;
  externalId: string | null;
  importBatchId: string | null;
  isRecurring: boolean;
  isTransfer: boolean;
  transferGroupId: string | null;
  isInvestment: boolean;
  isGoalContribution: boolean;
  isRefund: boolean;
  refundOfTransactionId: string | null;
  confidenceScore: number | null;
  reviewStatus: ReviewStatus;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
};

type FakeAuditLog = {
  id: string;
  userId: string;
  entityType: string;
  entityId: string;
  action: string;
  beforeJson?: unknown;
  afterJson?: unknown;
  source: string;
};

type FakeIdempotencyKey = {
  id: string;
  userId: string;
  key: string;
  transactionId: string;
  source: string;
  createdAt: Date;
};

export type FakeLedgerState = {
  accounts: FakeAccount[];
  categories: FakeCategory[];
  transactions: FakeTransaction[];
  auditLogs: FakeAuditLog[];
  idempotencyKeys: FakeIdempotencyKey[];
  failAuditLog?: boolean;
};

export function createFakeLedgerState(overrides: Partial<FakeLedgerState> = {}): FakeLedgerState {
  return {
    accounts: overrides.accounts ?? [
      { id: "account-1", userId: "user-1", currentBalance: new Prisma.Decimal("100.00"), deletedAt: null },
      { id: "account-2", userId: "user-1", currentBalance: new Prisma.Decimal("25.00"), deletedAt: null },
      { id: "foreign-account", userId: "user-2", currentBalance: new Prisma.Decimal("50.00"), deletedAt: null },
    ],
    categories: overrides.categories ?? [
      { id: "category-1", userId: "user-1" },
      { id: "foreign-category", userId: "user-2" },
    ],
    transactions: overrides.transactions ?? [],
    auditLogs: overrides.auditLogs ?? [],
    idempotencyKeys: overrides.idempotencyKeys ?? [],
    failAuditLog: overrides.failAuditLog ?? false,
  };
}

export function createFakeLedgerPrismaClient(state: FakeLedgerState): PrismaClient {
  return {
    async $transaction<T>(callback: (tx: Prisma.TransactionClient) => Promise<T>) {
      const workingState = cloneState(state);
      const tx = createFakeLedgerTransactionClient(workingState);
      const result = await callback(tx);
      commitState(state, workingState);
      return result;
    },
  } as PrismaClient;
}

export function createFakeLedgerTransactionClient(state: FakeLedgerState): Prisma.TransactionClient {
  return {
    merchantAlias: {
      findUnique: async () => null,
      upsert: async () => null,
    },
    merchant: {
      findUnique: async () => null,
      create: async () => null,
    },
    householdMember: {
      findMany: async () => [],
    },
    account: {
      findMany: async ({ where }: { where?: { userId?: string; id?: { in?: string[] } } }) => {
        let list = state.accounts.filter((a) => a.deletedAt === null);
        if (where?.userId) {
          list = list.filter((a) => a.userId === where.userId);
        }
        if (where?.id?.in) {
          const inIds = where.id.in;
          list = list.filter((a) => inIds.includes(a.id));
        }
        return list.map((a) => ({
          id: a.id,
          userId: a.userId,
          visibility: "PRIVATE" as const,
          householdId: null,
        }));
      },
      findFirst: async ({ where }: { where: { id: string; userId: string; deletedAt?: null } }) =>
        state.accounts.find((account) => account.id === where.id && account.userId === where.userId && account.deletedAt === null) ?? null,
      update: async ({ where, data }: { where: { id: string }; data: { currentBalance: { increment: Prisma.Decimal } } }) => {
        const account = state.accounts.find((candidate) => candidate.id === where.id);
        if (!account) throw new Error("Account not found");
        account.currentBalance = account.currentBalance.plus(data.currentBalance.increment);
        return account;
      },
    },
    category: {
      findFirst: async ({ where }: { where: { id: string; userId: string } }) =>
        state.categories.find((category) => category.id === where.id && category.userId === where.userId) ?? null,
    },
    transaction: {
      findFirst: async ({
        where,
      }: {
        where: { id?: string; userId: string; deletedAt?: null };
      }) =>
        state.transactions.find(
          (transaction) =>
            (where.id === undefined || transaction.id === where.id) &&
            transaction.userId === where.userId &&
            (where.deletedAt === undefined || transaction.deletedAt === null),
        ) ?? null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const transaction: FakeTransaction = {
          id: randomUUID(),
          userId: String(data.userId),
          accountId: String(data.accountId),
          categoryId: data.categoryId ? String(data.categoryId) : null,
          type: data.type as TransactionType,
          direction: data.direction as Direction,
          amount: new Prisma.Decimal(String(data.amount)),
          currency: "BRL",
          date: new Date(String(data.date)),
          competenceMonth: String(data.competenceMonth),
          description: String(data.description),
          normalizedDescription: data.normalizedDescription ? String(data.normalizedDescription) : null,
          merchantName: null,
          paymentMethod: null,
          status: TransactionStatus.CONFIRMED,
          source: String(data.source),
          externalId: data.externalId ? String(data.externalId) : null,
          importBatchId: data.importBatchId ? String(data.importBatchId) : null,
          isRecurring: false,
          isTransfer: Boolean(data.isTransfer),
          transferGroupId: null,
          isInvestment: Boolean(data.isInvestment),
          isGoalContribution: Boolean(data.isGoalContribution),
          isRefund: Boolean(data.isRefund),
          refundOfTransactionId: null,
          confidenceScore: data.confidenceScore === undefined ? null : Number(data.confidenceScore),
          reviewStatus: (data.reviewStatus as ReviewStatus | undefined) ?? ReviewStatus.NEEDS_REVIEW,
          notes: data.notes ? String(data.notes) : null,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
        };

        state.transactions.push(transaction);
        return transaction;
      },
      update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const transaction = state.transactions.find((candidate) => candidate.id === where.id);
        if (!transaction) throw new Error("Transaction not found");

        if (data.accountId !== undefined) transaction.accountId = String(data.accountId);
        if (data.categoryId !== undefined) transaction.categoryId = data.categoryId ? String(data.categoryId) : null;
        if (data.type !== undefined) transaction.type = data.type as TransactionType;
        if (data.direction !== undefined) transaction.direction = data.direction as Direction;
        if (data.amount !== undefined) transaction.amount = new Prisma.Decimal(String(data.amount));
        if (data.date !== undefined) transaction.date = new Date(String(data.date));
        if (data.competenceMonth !== undefined) transaction.competenceMonth = String(data.competenceMonth);
        if (data.description !== undefined) transaction.description = String(data.description);
        if (data.normalizedDescription !== undefined) transaction.normalizedDescription = data.normalizedDescription ? String(data.normalizedDescription) : null;
        if (data.reviewStatus !== undefined) transaction.reviewStatus = data.reviewStatus as ReviewStatus;
        if (data.notes !== undefined) transaction.notes = data.notes ? String(data.notes) : null;
        if (data.isInvestment !== undefined) transaction.isInvestment = Boolean(data.isInvestment);
        if (data.isTransfer !== undefined) transaction.isTransfer = Boolean(data.isTransfer);
        if (data.isGoalContribution !== undefined) transaction.isGoalContribution = Boolean(data.isGoalContribution);
        if (data.isRefund !== undefined) transaction.isRefund = Boolean(data.isRefund);
        if (data.status !== undefined) transaction.status = data.status as TransactionStatus;
        if (data.deletedAt !== undefined) transaction.deletedAt = data.deletedAt as Date;
        transaction.updatedAt = new Date();

        return transaction;
      },
    },
    auditLog: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        if (state.failAuditLog) {
          throw new Error("audit failed");
        }

        const auditLog: FakeAuditLog = {
          id: randomUUID(),
          userId: String(data.userId),
          entityType: String(data.entityType),
          entityId: String(data.entityId),
          action: String(data.action),
          beforeJson: data.beforeJson,
          afterJson: data.afterJson,
          source: data.source ? String(data.source) : "app",
        };

        state.auditLogs.push(auditLog);
        return auditLog;
      },
    },
    idempotencyKey: {
      findUnique: async ({ where }: { where: { userId_key: { userId: string; key: string } } }) =>
        state.idempotencyKeys.find(
          (record) => record.userId === where.userId_key.userId && record.key === where.userId_key.key,
        ) ?? null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const existing = state.idempotencyKeys.find(
          (record) => record.userId === data.userId && record.key === data.key,
        );
        if (existing) {
          throw new Error("duplicate idempotency key");
        }

        const record: FakeIdempotencyKey = {
          id: randomUUID(),
          userId: String(data.userId),
          key: String(data.key),
          transactionId: String(data.transactionId),
          source: data.source ? String(data.source) : "app",
          createdAt: new Date(),
        };

        state.idempotencyKeys.push(record);
        return record;
      },
    },
  } as unknown as Prisma.TransactionClient;
}

function cloneState(state: FakeLedgerState): FakeLedgerState {
  return {
    accounts: state.accounts.map((account) => ({
      ...account,
      currentBalance: new Prisma.Decimal(account.currentBalance.toString()),
      deletedAt: account.deletedAt ? new Date(account.deletedAt) : null,
    })),
    categories: state.categories.map((category) => ({ ...category })),
    transactions: state.transactions.map((transaction) => ({
      ...transaction,
      amount: new Prisma.Decimal(transaction.amount.toString()),
      date: new Date(transaction.date),
      createdAt: new Date(transaction.createdAt),
      updatedAt: new Date(transaction.updatedAt),
      deletedAt: transaction.deletedAt ? new Date(transaction.deletedAt) : null,
    })),
    auditLogs: state.auditLogs.map((auditLog) => ({ ...auditLog })),
    idempotencyKeys: state.idempotencyKeys.map((record) => ({
      ...record,
      createdAt: new Date(record.createdAt),
    })),
    failAuditLog: state.failAuditLog,
  };
}

function commitState(target: FakeLedgerState, source: FakeLedgerState) {
  target.accounts = source.accounts;
  target.categories = source.categories;
  target.transactions = source.transactions;
  target.auditLogs = source.auditLogs;
  target.idempotencyKeys = source.idempotencyKeys;
  target.failAuditLog = source.failAuditLog;
}
