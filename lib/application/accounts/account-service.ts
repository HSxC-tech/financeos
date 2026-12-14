import { AccountVisibility, PrismaClient, type AccountType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { toMoneyDecimal } from "@/lib/finance/canonical-money";

export class AccountLifecycleError extends Error {
  constructor(message = "Recurso nao encontrado.") {
    super(message);
    this.name = "AccountLifecycleError";
  }
}

export function createAccountService(client: PrismaClient = prisma) {
  return {
    list: async (userId: string, activeOnly = false) => {
      // Buscar famílias do usuário para também listar contas com visibilidade HOUSEHOLD
      const memberships = await client.householdMember.findMany({
        where: { userId },
        select: { householdId: true },
      });
      const householdIds = memberships.map((m) => m.householdId);

      return client.account.findMany({
        where: {
          OR: [
            { userId },
            ...(householdIds.length > 0
              ? [{ visibility: AccountVisibility.HOUSEHOLD, householdId: { in: householdIds } }]
              : []),
          ],
          ...(activeOnly ? { isActive: true, deletedAt: null } : {}),
        },
        include: { household: true },
        orderBy: { name: "asc" },
      });
    },
    create: (input: {
      userId: string;
      name: string;
      type: AccountType;
      currency: string;
      initialBalance: number;
      visibility?: AccountVisibility;
      householdId?: string | null;
    }) =>
      client.account.create({
        data: {
          userId: input.userId,
          name: input.name,
          type: input.type,
          currency: input.currency,
          visibility: input.visibility || AccountVisibility.PRIVATE,
          householdId: input.householdId || null,
          initialBalance: toMoneyDecimal(input.initialBalance),
          currentBalance: toMoneyDecimal(input.initialBalance),
        },
      }),
    rename: async (input: {
      userId: string;
      accountId: string;
      name: string;
      visibility?: AccountVisibility;
      householdId?: string | null;
    }) => {
      await requireOwnedAccount(client, input.userId, input.accountId);
      return client.account.update({
        where: { id: input.accountId },
        data: {
          name: input.name,
          ...(input.visibility ? { visibility: input.visibility } : {}),
          ...(input.householdId !== undefined ? { householdId: input.householdId } : {}),
        },
      });
    },
    archive: async (input: { userId: string; accountId: string }) => {
      await requireOwnedAccount(client, input.userId, input.accountId);
      return client.account.update({
        where: { id: input.accountId },
        data: { isActive: false, deletedAt: new Date() },
      });
    },
  };
}

async function requireOwnedAccount(client: Pick<PrismaClient, "account">, userId: string, accountId: string) {
  const account = await client.account.findFirst({ where: { id: accountId, userId } });
  if (!account) throw new AccountLifecycleError();
  return account;
}
