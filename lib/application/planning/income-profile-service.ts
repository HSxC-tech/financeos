import { PrismaClient, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getScopeKey, ScopeContext } from "@/lib/application/merchants/merchant-service";
import { auditLogWithClient } from "@/lib/security/audit";

export function createIncomeProfileService(client: PrismaClient = prisma) {
  return {
    setIncomeProfile: async (input: {
      scope: ScopeContext;
      sourceCategoryId?: string | null;
      manualAmount?: number | null;
    }) => {
      if (!input.sourceCategoryId && !input.manualAmount) {
        throw new Error("Informe uma categoria de receita ou valor manual.");
      }
      if (input.sourceCategoryId && input.manualAmount) {
        throw new Error("Escolha apenas uma fonte: categoria ou valor manual.");
      }

      const scopeKey = getScopeKey(input.scope);
      const now = new Date();

      // Finalizar perfil ativo anterior se existir
      const active = await client.incomeProfile.findFirst({
        where: { scopeKey, endsAt: null },
      });

      if (active) {
        await client.incomeProfile.update({
          where: { id: active.id },
          data: { endsAt: now },
        });
      }

      const created = await client.incomeProfile.create({
        data: {
          scopeKey,
          householdId: input.scope.householdId || null,
          ownerUserId: input.scope.userId,
          sourceCategoryId: input.sourceCategoryId || null,
          manualAmount: input.manualAmount ? new Prisma.Decimal(input.manualAmount) : null,
          startsAt: now,
          endsAt: null,
        },
      });

      await auditLogWithClient(client, {
        userId: input.scope.userId,
        entityType: "incomeProfile",
        entityId: created.id,
        action: "set_income_profile",
        beforeJson: active,
        afterJson: created,
        source: "app",
      });

      return created;
    },

    getCurrentIncomeProfile: async (scope: ScopeContext) => {
      const scopeKey = getScopeKey(scope);
      return client.incomeProfile.findFirst({
        where: { scopeKey, endsAt: null },
        include: { sourceCategory: true },
        orderBy: { startsAt: "desc" },
      });
    },

    resolveIncomeBase: async (
      scope: ScopeContext,
      period: { start: Date; end: Date }
    ): Promise<Prisma.Decimal | null> => {
      const scopeKey = getScopeKey(scope);
      const profile = await client.incomeProfile.findFirst({
        where: { scopeKey, endsAt: null },
      });

      if (!profile) return null;

      if (profile.manualAmount) {
        return profile.manualAmount;
      }

      if (profile.sourceCategoryId) {
        const aggr = await client.transaction.aggregate({
          where: {
            userId: scope.userId,
            categoryId: profile.sourceCategoryId,
            deletedAt: null,
            isTransfer: false,
            isRefund: false,
            isInvestment: false,
            direction: "IN",
            date: { gte: period.start, lte: period.end },
          },
          _sum: { amount: true },
        });

        return aggr._sum.amount ? new Prisma.Decimal(aggr._sum.amount.toString()) : new Prisma.Decimal(0);
      }

      return null;
    },
  };
}
