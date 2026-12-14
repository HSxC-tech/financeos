import { PrismaClient, ExpenseNecessity, ExpenseVariability } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getScopeKey, ScopeContext } from "@/lib/application/merchants/merchant-service";
import { auditLogWithClient } from "@/lib/security/audit";

export type ExpenseProfileSource = "MERCHANT" | "CATEGORY" | "NONE";

export type ProfileData = {
  necessity?: ExpenseNecessity | null;
  variability?: ExpenseVariability | null;
  financialCharge?: boolean | null;
};

export type ResolvedExpenseProfile = {
  necessity: ExpenseNecessity;
  variability: ExpenseVariability;
  financialCharge: boolean;
  source: ExpenseProfileSource;
};

export function resolveExpenseProfile(input: {
  merchant?: ProfileData | null;
  category?: ProfileData | null;
}): ResolvedExpenseProfile {
  if (input.merchant && (input.merchant.necessity || input.merchant.variability || input.merchant.financialCharge)) {
    return {
      necessity: input.merchant.necessity || "UNCLASSIFIED",
      variability: input.merchant.variability || "UNCLASSIFIED",
      financialCharge: Boolean(input.merchant.financialCharge),
      source: "MERCHANT",
    };
  }

  if (input.category && (input.category.necessity || input.category.variability || input.category.financialCharge)) {
    return {
      necessity: input.category.necessity || "UNCLASSIFIED",
      variability: input.category.variability || "UNCLASSIFIED",
      financialCharge: Boolean(input.category.financialCharge),
      source: "CATEGORY",
    };
  }

  return {
    necessity: "UNCLASSIFIED",
    variability: "UNCLASSIFIED",
    financialCharge: false,
    source: "NONE",
  };
}

export function createExpenseProfileService(client: PrismaClient = prisma) {
  return {
    upsertProfile: async (input: {
      scope: ScopeContext;
      categoryId?: string;
      merchantId?: string;
      necessity?: ExpenseNecessity;
      variability?: ExpenseVariability;
      financialCharge?: boolean;
    }) => {
      if (!input.categoryId && !input.merchantId) {
        throw new Error("Target categoryId or merchantId is required");
      }
      if (input.categoryId && input.merchantId) {
        throw new Error("Specify either categoryId or merchantId, not both");
      }

      const scopeKey = getScopeKey(input.scope);

      let existing = null;
      if (input.categoryId) {
        existing = await client.expenseProfile.findFirst({ where: { scopeKey, categoryId: input.categoryId } });
      } else if (input.merchantId) {
        existing = await client.expenseProfile.findFirst({ where: { scopeKey, merchantId: input.merchantId } });
      }

      const necessity = input.necessity || "UNCLASSIFIED";
      const variability = input.variability || "UNCLASSIFIED";
      const financialCharge = Boolean(input.financialCharge);

      let result;
      if (existing) {
        result = await client.expenseProfile.update({
          where: { id: existing.id },
          data: { necessity, variability, financialCharge },
        });
      } else {
        result = await client.expenseProfile.create({
          data: {
            scopeKey,
            householdId: input.scope.householdId || null,
            ownerUserId: input.scope.userId,
            createdByUserId: input.scope.userId,
            categoryId: input.categoryId || null,
            merchantId: input.merchantId || null,
            necessity,
            variability,
            financialCharge,
          },
        });
      }

      await auditLogWithClient(client, {
        userId: input.scope.userId,
        entityType: "expenseProfile",
        entityId: result.id,
        action: existing ? "update" : "create",
        beforeJson: existing,
        afterJson: result,
        source: "app",
      });

      return result;
    },

    getProfile: async (input: { scope: ScopeContext; categoryId?: string; merchantId?: string }) => {
      const scopeKey = getScopeKey(input.scope);
      if (input.categoryId) {
        return client.expenseProfile.findFirst({ where: { scopeKey, categoryId: input.categoryId } });
      }
      if (input.merchantId) {
        return client.expenseProfile.findFirst({ where: { scopeKey, merchantId: input.merchantId } });
      }
      return null;
    },
  };
}
