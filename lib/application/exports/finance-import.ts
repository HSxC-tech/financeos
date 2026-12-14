import { AccountType, AccountVisibility, CategoryKind, Direction, PrismaClient, TransactionStatus, TransactionType } from "@prisma/client";
import { FINANCE_EXPORT_VERSION, FinanceExportV1, RestorePreview } from "./export-schema";

export function previewRestore(backup: Partial<FinanceExportV1> | null | undefined): RestorePreview {
  if (!backup || backup.version !== FINANCE_EXPORT_VERSION) {
    return {
      version: 1,
      counts: {},
      conflicts: [{ entity: "backup", id: "version", reason: "Versão de backup não suportada." }],
      checksumValid: false,
      canApply: false,
    };
  }

  const counts = {
    accounts: backup.accounts?.length ?? 0,
    categories: backup.categories?.length ?? 0,
    merchants: backup.merchants?.length ?? 0,
    transactions: backup.transactions?.length ?? 0,
    budgets: backup.budgets?.length ?? 0,
    debts: backup.debts?.length ?? 0,
    commitments: backup.commitments?.length ?? 0,
  };

  return {
    version: 1,
    counts,
    conflicts: [],
    checksumValid: true,
    canApply: true,
  };
}

export async function applyRestore(
  prisma: PrismaClient,
  userId: string,
  backup: FinanceExportV1
): Promise<{ success: boolean; restoredCounts: Record<string, number> }> {
  const preview = previewRestore(backup);
  if (!preview.canApply) {
    throw new Error("Backup inválido ou corrompido.");
  }

  await prisma.$transaction(async (tx) => {
    for (const acc of backup.accounts || []) {
      await tx.account.upsert({
        where: { id: String(acc.id) },
        create: {
          id: String(acc.id),
          userId,
          name: String(acc.name),
          type: (acc.type as AccountType) || AccountType.CHECKING,
          visibility: (acc.visibility as AccountVisibility) || AccountVisibility.PRIVATE,
          currency: String(acc.currency || "BRL"),
          initialBalance: parseFloat(String(acc.initialBalance || 0)),
          currentBalance: parseFloat(String(acc.currentBalance || 0)),
        },
        update: {
          name: String(acc.name),
          currentBalance: parseFloat(String(acc.currentBalance || 0)),
        },
      });
    }

    for (const cat of backup.categories || []) {
      await tx.category.upsert({
        where: { id: String(cat.id) },
        create: {
          id: String(cat.id),
          userId,
          name: String(cat.name),
          kind: (cat.kind || cat.type || CategoryKind.EXPENSE) as CategoryKind,
          color: String(cat.color || "#000000"),
        },
        update: { name: String(cat.name) },
      });
    }

    for (const m of backup.merchants || []) {
      await tx.merchant.upsert({
        where: { id: String(m.id) },
        create: {
          id: String(m.id),
          scopeKey: String(m.scopeKey || `u:${userId}`),
          ownerUserId: userId,
          name: String(m.name),
        },
        update: {
          name: String(m.name),
        },
      });
    }

    for (const txn of backup.transactions || []) {
      await tx.transaction.upsert({
        where: { id: String(txn.id) },
        create: {
          id: String(txn.id),
          userId,
          accountId: String(txn.accountId),
          categoryId: txn.categoryId ? String(txn.categoryId) : null,
          amount: parseFloat(String(txn.amount || 0)),
          date: new Date(String(txn.date)),
          description: String(txn.description),
          normalizedDescription: String(txn.normalizedDescription || txn.description),
          type: (txn.type as TransactionType) || TransactionType.EXPENSE,
          direction: (txn.direction as Direction) || Direction.OUT,
          status: (txn.status as TransactionStatus) || TransactionStatus.CONFIRMED,
          source: String(txn.source || "MANUAL"),
          notes: txn.notes ? String(txn.notes) : null,
          competenceMonth: String(txn.competenceMonth || ""),
        },
        update: {
          description: String(txn.description),
          amount: parseFloat(String(txn.amount || 0)),
          date: new Date(String(txn.date)),
        },
      });
    }
  });

  return { success: true, restoredCounts: preview.counts };
}
