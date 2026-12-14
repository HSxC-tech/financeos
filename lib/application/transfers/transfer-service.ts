import { randomUUID } from "node:crypto";
import { Direction, Prisma, PrismaClient, ReviewStatus, TransactionStatus, TransactionType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { createLedgerTransaction } from "@/lib/finance/transactions";
import { getCompetenceMonth, normalizeDescription } from "@/lib/finance/normalizer";
import { auditLogWithClient } from "@/lib/security/audit";
import { createTransferSchema } from "@/lib/validators/transfer.schema";
import { resolveAccountScope } from "@/lib/finance/account-scope";

export class TransferServiceError extends Error { constructor() { super("Recurso nao encontrado."); } }
type CreateInput = { userId: string; sourceAccountId: string; destinationAccountId: string; amount: number; date: Date; description: string; idempotencyKey?: string };

export function createTransferService(client: PrismaClient = prisma) {
  return {
    create: async (input: CreateInput) => {
      try { return await client.$transaction((tx) => createTransferInTx(tx, input)); }
      catch (error) {
        if (input.idempotencyKey && error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
          return client.$transaction((tx) => createTransferInTx(tx, input));
        }
        throw error;
      }
    },
    update: (input: { userId: string; transferGroupId: string; amount?: number; date?: Date; description?: string }) => client.$transaction((tx) => updateTransferInTx(tx, input)),
    delete: (input: { userId: string; transferGroupId: string }) => client.$transaction((tx) => deleteTransferInTx(tx, input)),
  };
}

export async function updateTransferInTx(tx: Prisma.TransactionClient, input: { userId: string; transferGroupId: string; amount?: number; date?: Date; description?: string }) {
  const legs = await requirePair(tx, input.userId, input.transferGroupId);
  const amount = input.amount === undefined ? Number(legs[0].amount) : createTransferSchema.shape.amount.parse(input.amount);
  const date = input.date ?? legs[0].date;
  const description = input.description?.trim() || legs[0].description;
  if (!description) throw new TransferServiceError();
  const difference = new Prisma.Decimal(amount).minus(legs[0].amount);
  for (const leg of legs) {
    await tx.transaction.update({ where: { id: leg.id }, data: { amount, date, competenceMonth: getCompetenceMonth(date), description, normalizedDescription: normalizeDescription(description) } });
    if (!difference.isZero()) await tx.account.update({ where: { id: leg.accountId }, data: { currentBalance: { increment: leg.direction === Direction.OUT ? difference.negated() : difference } } });
  }
  await auditLogWithClient(tx, { userId: input.userId, entityType: "transfer", entityId: input.transferGroupId, action: "update", afterJson: { amount, date, description }, source: "transfer" });
}

export async function createTransferInTx(tx: Prisma.TransactionClient, input: CreateInput) {
  const data = createTransferSchema.parse(input);
  if (input.idempotencyKey) {
    const replay = await tx.idempotencyKey.findUnique({ where: { userId_key: { userId: input.userId, key: input.idempotencyKey } } });
    if (replay) {
      const source = await tx.transaction.findFirst({ where: { id: replay.transactionId, userId: input.userId } });
      if (source?.transferGroupId) {
        const destination = await tx.transaction.findFirst({ where: { userId: input.userId, transferGroupId: source.transferGroupId, id: { not: source.id } } });
        if (destination) return { groupId: source.transferGroupId, source, destination };
      }
    }
  }
  const validAccountIds = await resolveAccountScope(tx as unknown as PrismaClient, { userId: input.userId, accountIds: [data.sourceAccountId, data.destinationAccountId] }, "write").catch(() => []);
  if (validAccountIds.length !== 2) throw new TransferServiceError();
  const accounts = await tx.account.findMany({ where: { id: { in: validAccountIds } }, select: { id: true, currency: true } });
  if (accounts.length !== 2 || accounts[0].currency !== accounts[1].currency) throw new TransferServiceError();
  const groupId = randomUUID();
  const common = { userId: input.userId, type: TransactionType.TRANSFER, amount: data.amount, date: data.date, description: data.description, source: "transfer", reviewStatus: ReviewStatus.REVIEWED, transferGroupId: groupId };
  const source = await createLedgerTransaction(tx, { ...common, accountId: data.sourceAccountId, direction: Direction.OUT });
  const destination = await createLedgerTransaction(tx, { ...common, accountId: data.destinationAccountId, direction: Direction.IN });
  await auditLogWithClient(tx, { userId: input.userId, entityType: "transfer", entityId: groupId, action: "create", afterJson: { sourceId: source.id, destinationId: destination.id, amount: data.amount }, source: "transfer" });
  if (input.idempotencyKey) await tx.idempotencyKey.create({ data: { userId: input.userId, key: input.idempotencyKey, transactionId: source.id, source: "transfer" } });
  return { groupId, source, destination };
}

export async function deleteTransferInTx(tx: Prisma.TransactionClient, input: { userId: string; transferGroupId: string }) {
  const legs = await requirePair(tx, input.userId, input.transferGroupId);
  for (const leg of legs) await tx.account.update({ where: { id: leg.accountId }, data: { currentBalance: { increment: leg.direction === Direction.OUT ? leg.amount : new Prisma.Decimal(leg.amount).negated() } } });
  await tx.transaction.updateMany({ where: { id: { in: legs.map((leg) => leg.id) } }, data: { deletedAt: new Date(), status: TransactionStatus.DELETED } });
  await auditLogWithClient(tx, { userId: input.userId, entityType: "transfer", entityId: input.transferGroupId, action: "soft_delete", afterJson: { legIds: legs.map((leg) => leg.id) }, source: "transfer" });
}

async function requirePair(tx: Prisma.TransactionClient, userId: string, transferGroupId: string) {
  const legs = await tx.transaction.findMany({ where: { userId, transferGroupId, type: TransactionType.TRANSFER, isTransfer: true, deletedAt: null } });
  if (legs.length !== 2 || legs.filter((leg) => leg.direction === Direction.OUT).length !== 1 || legs.filter((leg) => leg.direction === Direction.IN).length !== 1 || legs[0].amount.comparedTo(legs[1].amount) !== 0) throw new TransferServiceError();
  return legs;
}

