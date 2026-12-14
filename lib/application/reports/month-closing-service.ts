import { PrismaClient, TransactionStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { buildMonthlySnapshot } from "@/lib/finance/monthly-snapshot";
import { monthCloseSchema } from "@/lib/validators/month-close.schema";

export class MonthClosingError extends Error { constructor(message = "Recurso nao encontrado.") { super(message); } }

export function createMonthClosingService(client: PrismaClient = prisma) { return {
  preview: (userId: string, month: string, accountIds?: string[]) => build(client, userId, month, accountIds),
  close: async (input: { userId: string; month: string; confirmReclose?: boolean; accountIds?: string[] }) => {
    const data = monthCloseSchema.parse(input);
    const scopeKey = [...new Set(input.accountIds || [])].sort().join(",");
    return client.$transaction(async (tx) => {
      const snapshot = await build(tx as unknown as PrismaClient, input.userId, data.month, input.accountIds);
      const latest = await tx.monthlyCloseVersion.findFirst({ where: { userId: input.userId, month: data.month, scopeKey }, orderBy: { version: "desc" } });
      if (latest?.sourceFingerprint === snapshot.fingerprint) return { status: "UNCHANGED" as const, close: latest, snapshot };
      if (latest && !data.confirmReclose) return { status: "STALE" as const, close: latest, snapshot };
      const version = (latest?.version || 0) + 1;
      const close = await tx.monthlyCloseVersion.create({ data: { userId: input.userId, month: data.month, scopeKey, version, sourceFingerprint: snapshot.fingerprint, snapshotData: snapshot, reportData: { calculationVersion: snapshot.calculationVersion, summary: snapshot.summary } } });
      await tx.auditLog.create({ data: { userId: input.userId, entityType: "monthlyClose", entityId: close.id, action: latest ? "reclose" : "close", afterJson: { month: data.month, scopeKey, version, fingerprint: snapshot.fingerprint } } });
      return { status: "CLOSED" as const, close, snapshot };
    });
  },
  latest: (userId: string, month: string, accountIds?: string[]) => client.monthlyCloseVersion.findFirst({ where: { userId, month, scopeKey: [...new Set(accountIds || [])].sort().join(",") }, orderBy: { version: "desc" } }),
}; }

async function build(client: PrismaClient, userId: string, month: string, accountIds?: string[]) {
  const transactions = await client.transaction.findMany({ where: { userId, ...(accountIds ? { accountId: { in: accountIds } } : {}), competenceMonth: month, status: TransactionStatus.CONFIRMED, deletedAt: null }, select: { id: true, date: true, amount: true, type: true, direction: true, status: true, isTransfer: true, isInvestment: true, isGoalContribution: true, isRefund: true }, orderBy: { id: "asc" } });
  return buildMonthlySnapshot(month, transactions);
}
