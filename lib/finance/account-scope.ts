import type { PrismaClient } from "@prisma/client";
import { AccountVisibility } from "@prisma/client";
import { resolveAccountAccessRule } from "@/lib/application/households/household-context";

export type AccountScope = {
  userId: string;
  householdId?: string;
  accountIds?: string[];
  month?: string;
};

export class AccountScopeError extends Error {
  constructor() {
    super("Conta não encontrada ou não autorizada.");
  }
}

export async function resolveAccountScope(
  client: PrismaClient,
  scope: AccountScope,
  accessLevel: "read" | "write" = "read"
): Promise<string[]> {
  const requestedIds = [...new Set(scope.accountIds?.filter(Boolean) || [])];

  const userMemberships = await client.householdMember.findMany({
    where: { userId: scope.userId },
  });

  const membershipMap = new Map(userMemberships.map((m) => [m.householdId, m.role]));
  const candidateHouseholds = [...membershipMap.keys()];

  const accounts = await client.account.findMany({
    where: {
      deletedAt: null,
      OR: [
        { userId: scope.userId },
        ...(candidateHouseholds.length > 0
          ? [
              {
                visibility: AccountVisibility.HOUSEHOLD,
                householdId: { in: candidateHouseholds },
              },
            ]
          : []),
      ],
      ...(requestedIds.length > 0 ? { id: { in: requestedIds } } : {}),
      ...(scope.householdId ? { householdId: scope.householdId } : {}),
    },
    select: {
      id: true,
      userId: true,
      visibility: true,
      householdId: true,
    },
    orderBy: { id: "asc" },
  });

  const authorized = accounts.filter((acc) => {
    const role = acc.householdId ? membershipMap.get(acc.householdId) || null : null;
    const permissions = resolveAccountAccessRule({
      accountUserId: acc.userId,
      accountVisibility: acc.visibility,
      accountHouseholdId: acc.householdId,
      actorUserId: scope.userId,
      actorHouseholdRole: role,
    });
    return accessLevel === "write" ? permissions.write : permissions.read;
  });

  if (requestedIds.length > 0 && authorized.length !== requestedIds.length) {
    throw new AccountScopeError();
  }

  return authorized.map((account) => account.id);
}
