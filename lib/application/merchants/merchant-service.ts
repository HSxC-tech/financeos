import type { PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { normalizeMerchantCandidate } from "./merchant-normalizer";

export type ScopeContext = {
  userId: string;
  householdId?: string | null;
};

export function getScopeKey(scope: ScopeContext): string {
  return scope.householdId ? `household:${scope.householdId}` : `user:${scope.userId}`;
}

export type MerchantResolution = {
  merchantId: string | null;
  displayName: string;
  source: "alias" | "unresolved" | "manual";
  confidence: 1 | 0;
};

export function createMerchantService(client: PrismaClient = prisma) {
  return {
    resolveMerchant: async (
      scope: ScopeContext,
      description: string
    ): Promise<MerchantResolution> => {
      const normalized = normalizeMerchantCandidate(description);
      if (!normalized) {
        return { merchantId: null, displayName: description, source: "unresolved", confidence: 0 };
      }

      const scopeKey = getScopeKey(scope);

      if (!client?.merchantAlias) {
        return { merchantId: null, displayName: description, source: "unresolved", confidence: 0 };
      }

      const alias = await client.merchantAlias.findUnique({
        where: { scopeKey_normalized: { scopeKey, normalized } },
        include: { merchant: true },
      });

      if (alias) {
        return {
          merchantId: alias.merchantId,
          displayName: alias.merchant.name,
          source: "alias",
          confidence: 1,
        };
      }

      return {
        merchantId: null,
        displayName: description,
        source: "unresolved",
        confidence: 0,
      };
    },

    linkAlias: async (input: {
      scope: ScopeContext;
      merchantName: string;
      rawDescription: string;
    }) => {
      const scopeKey = getScopeKey(input.scope);
      const name = input.merchantName.trim();
      const normalized = normalizeMerchantCandidate(input.rawDescription);
      if (!name || !normalized) throw new Error("Nome ou descrição inválidos.");

      let merchant = await client.merchant.findUnique({
        where: { scopeKey_name: { scopeKey, name } },
      });

      if (!merchant) {
        merchant = await client.merchant.create({
          data: {
            scopeKey,
            householdId: input.scope.householdId || null,
            ownerUserId: input.scope.userId,
            name,
          },
        });
      }

      const alias = await client.merchantAlias.upsert({
        where: { scopeKey_normalized: { scopeKey, normalized } },
        create: {
          merchantId: merchant.id,
          scopeKey,
          normalized,
        },
        update: {
          merchantId: merchant.id,
        },
      });

      // Atualizar transações existentes com essa mesma descrição no escopo
      const candidateTransactions = await client.transaction.findMany({
        where: {
          userId: input.scope.userId,
          deletedAt: null,
        },
        select: { id: true, description: true, displayDescription: true, rawDescription: true },
      });

      const matchingIds = candidateTransactions
        .filter(
          (t) =>
            normalizeMerchantCandidate(t.rawDescription || t.displayDescription || t.description) ===
            normalized
        )
        .map((t) => t.id);

      if (matchingIds.length > 0) {
        await client.transaction.updateMany({
          where: { id: { in: matchingIds } },
          data: { merchantId: merchant.id, merchantName: merchant.name },
        });
      }

      return { merchant, alias, updatedTransactionsCount: matchingIds.length };
    },
  };
}
