import { PrismaClient, RecurrenceStatus, RecurrenceCadence, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { detectCadence, CandidateInputRow } from "./recurrence-detector";
import { getScopeKey, ScopeContext } from "@/lib/application/merchants/merchant-service";
import { auditLogWithClient } from "@/lib/security/audit";

export class RecurrenceServiceError extends Error {
  constructor(message = "Recurso não encontrado.") {
    super(message);
    this.name = "RecurrenceServiceError";
  }
}

export function createRecurrenceService(client: PrismaClient = prisma) {
  return {
    scanAndDetect: async (scope: ScopeContext) => {
      const scopeKey = getScopeKey(scope);
      const transactions = await client.transaction.findMany({
        where: {
          userId: scope.userId,
          deletedAt: null,
          isTransfer: false,
          isRefund: false,
          isInvestment: false,
        },
        select: {
          id: true,
          date: true,
          amount: true,
          merchantId: true,
          description: true,
          normalizedDescription: true,
        },
        orderBy: { date: "asc" },
      });

      // Agrupar por merchantId ou normalizedDescription
      const groups = new Map<string, typeof transactions>();
      for (const t of transactions) {
        const key = t.merchantId ? `merchant:${t.merchantId}` : `desc:${t.normalizedDescription || t.description}`;
        const list = groups.get(key) || [];
        list.push(t);
        groups.set(key, list);
      }

      const detectedPatterns = [];

      for (const [key, list] of groups) {
        const inputRows: CandidateInputRow[] = list.map((t) => ({
          id: t.id,
          date: t.date,
          amountCents: Math.round(Number(t.amount.toString()) * 100),
        }));

        const result = detectCadence(inputRows);
        if (!result) continue;

        const merchantId = key.startsWith("merchant:") ? key.slice(9) : null;
        const medianAmountDecimal = new Prisma.Decimal(result.medianAmountCents / 100);

        // Calcular próxima data esperada
        const lastDate = list[list.length - 1].date;
        const nextExpectedDate = new Date(lastDate);
        if (result.cadence === "MONTHLY") {
          nextExpectedDate.setMonth(nextExpectedDate.getMonth() + 1);
        } else {
          nextExpectedDate.setDate(nextExpectedDate.getDate() + 7);
        }

        // Buscar padrão existente
        const existing = await client.recurrencePattern.findFirst({
          where: {
            scopeKey,
            ...(merchantId ? { merchantId } : { evidenceTransactionIds: { equals: result.transactionIds } }),
          },
        });

        if (!existing) {
          const created = await client.recurrencePattern.create({
            data: {
              scopeKey,
              householdId: scope.householdId || null,
              ownerUserId: scope.userId,
              merchantId,
              cadence: result.cadence as RecurrenceCadence,
              status: RecurrenceStatus.CANDIDATE,
              medianAmount: medianAmountDecimal,
              confidence: result.confidence,
              evidenceTransactionIds: result.transactionIds,
              nextExpectedDate,
            },
          });
          detectedPatterns.push(created);
        } else {
          const updated = await client.recurrencePattern.update({
            where: { id: existing.id },
            data: {
              medianAmount: medianAmountDecimal,
              confidence: result.confidence,
              evidenceTransactionIds: result.transactionIds,
              nextExpectedDate,
            },
          });
          detectedPatterns.push(updated);
        }
      }

      return detectedPatterns;
    },

    updatePatternStatus: async (input: {
      scope: ScopeContext;
      patternId: string;
      status: RecurrenceStatus;
    }) => {
      const scopeKey = getScopeKey(input.scope);
      const pattern = await client.recurrencePattern.findFirst({
        where: { id: input.patternId, scopeKey },
      });

      if (!pattern) throw new RecurrenceServiceError();

      const updated = await client.recurrencePattern.update({
        where: { id: pattern.id },
        data: { status: input.status },
      });

      await auditLogWithClient(client, {
        userId: input.scope.userId,
        entityType: "recurrencePattern",
        entityId: updated.id,
        action: `status_${input.status.toLowerCase()}`,
        beforeJson: pattern,
        afterJson: updated,
        source: "app",
      });

      return updated;
    },

    listPatterns: async (scope: ScopeContext, status?: RecurrenceStatus) => {
      const scopeKey = getScopeKey(scope);
      return client.recurrencePattern.findMany({
        where: {
          scopeKey,
          ...(status ? { status } : {}),
        },
        include: {
          merchant: true,
        },
        orderBy: { createdAt: "desc" },
      });
    },
  };
}
