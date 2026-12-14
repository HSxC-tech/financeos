import { PrismaClient, Prisma, Direction, RecurrenceCadence, RecurrenceStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { auditLogWithClient } from "@/lib/security/audit";

export function createCommitmentService(client: PrismaClient = prisma) {
  return {
    createCommitment: async (input: {
      actorUserId: string;
      householdId?: string;
      name: string;
      direction: Direction;
      amount: number;
      cadence?: RecurrenceCadence;
      nextDate: Date;
      endDate?: Date;
      categoryId?: string;
    }) => {
      const scopeKey = input.householdId ? `household:${input.householdId}` : `user:${input.actorUserId}`;

      const commitment = await client.financialCommitment.create({
        data: {
          scopeKey,
          householdId: input.householdId ?? null,
          ownerUserId: input.actorUserId,
          name: input.name,
          direction: input.direction,
          amount: new Prisma.Decimal(input.amount),
          cadence: input.cadence ?? RecurrenceCadence.MONTHLY,
          nextDate: input.nextDate,
          endDate: input.endDate ?? null,
          categoryId: input.categoryId ?? null,
          status: RecurrenceStatus.CONFIRMED,
        },
      });

      await auditLogWithClient(client, {
        userId: input.actorUserId,
        entityType: "financial_commitment",
        entityId: commitment.id,
        action: "create",
        afterJson: commitment,
        source: "commitments",
      });

      return commitment;
    },

    listCommitments: async (userId: string) => {
      return client.financialCommitment.findMany({
        where: { ownerUserId: userId, status: RecurrenceStatus.CONFIRMED },
        orderBy: { nextDate: "asc" },
      });
    },
  };
}
