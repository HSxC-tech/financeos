import crypto from "node:crypto";
import { HouseholdRole, PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "@/lib/db/prisma";
import {
  canManageMembers,
  createHouseholdSchema,
  inviteHouseholdMemberSchema,
} from "@/lib/validators/household.schema";

export class HouseholdPermissionError extends Error {
  constructor(message = "Acesso ou permissão negada na família.") {
    super(message);
  }
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function createHouseholdService(prisma: PrismaClient = defaultPrisma) {
  return {
    async create(input: { actorUserId: string; name: string }): Promise<{ id: string }> {
      const parsed = createHouseholdSchema.parse({ name: input.name });

      await prisma.appUser.upsert({
        where: { id: input.actorUserId },
        update: {},
        create: { id: input.actorUserId },
      });

      const household = await prisma.$transaction(async (tx) => {
        const created = await tx.household.create({
          data: {
            name: parsed.name,
            members: {
              create: {
                userId: input.actorUserId,
                role: HouseholdRole.OWNER,
              },
            },
          },
        });

        await tx.auditLog.create({
          data: {
            userId: input.actorUserId,
            entityType: "household",
            entityId: created.id,
            action: "create_household",
            afterJson: { name: created.name },
          },
        });

        return created;
      });

      return { id: household.id };
    },

    async listForUser(userId: string): Promise<Array<{ id: string; name: string; role: HouseholdRole }>> {
      const memberships = await prisma.householdMember.findMany({
        where: { userId },
        include: { household: true },
        orderBy: { joinedAt: "asc" },
      });

      return memberships.map((m) => ({
        id: m.household.id,
        name: m.household.name,
        role: m.role,
      }));
    },

    async invite(input: {
      actorUserId: string;
      householdId: string;
      email: string;
      role: Exclude<HouseholdRole, "OWNER">;
    }): Promise<{ token: string; expiresAt: Date }> {
      const parsed = inviteHouseholdMemberSchema.parse({
        email: input.email,
        role: input.role,
      });

      const actorMember = await prisma.householdMember.findUnique({
        where: {
          householdId_userId: {
            householdId: input.householdId,
            userId: input.actorUserId,
          },
        },
      });

      if (!actorMember || (actorMember.role !== HouseholdRole.OWNER && actorMember.role !== HouseholdRole.ADMIN)) {
        throw new HouseholdPermissionError("Apenas OWNER ou ADMIN podem convidar novos membros.");
      }

      const token = crypto.randomBytes(32).toString("hex");
      const tokenHash = hashToken(token);
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

      await prisma.$transaction(async (tx) => {
        await tx.householdInvite.create({
          data: {
            householdId: input.householdId,
            emailNormalized: parsed.email,
            role: parsed.role,
            tokenHash,
            expiresAt,
          },
        });

        await tx.auditLog.create({
          data: {
            userId: input.actorUserId,
            entityType: "householdInvite",
            entityId: input.householdId,
            action: "invite_household_member",
            afterJson: { email: parsed.email, role: parsed.role, expiresAt },
          },
        });
      });

      return { token, expiresAt };
    },

    async acceptInvite(input: { userId: string; token: string }): Promise<{ householdId: string }> {
      const tokenHash = hashToken(input.token);

      const invite = await prisma.householdInvite.findUnique({
        where: { tokenHash },
      });

      if (!invite || invite.acceptedAt || invite.expiresAt < new Date()) {
        throw new HouseholdPermissionError("Convite inválido, expirado ou já utilizado.");
      }

      await prisma.appUser.upsert({
        where: { id: input.userId },
        update: {},
        create: { id: input.userId },
      });

      await prisma.$transaction(async (tx) => {
        await tx.householdInvite.update({
          where: { id: invite.id },
          data: { acceptedAt: new Date() },
        });

        await tx.householdMember.upsert({
          where: {
            householdId_userId: {
              householdId: invite.householdId,
              userId: input.userId,
            },
          },
          update: { role: invite.role },
          create: {
            householdId: invite.householdId,
            userId: input.userId,
            role: invite.role,
          },
        });

        await tx.auditLog.create({
          data: {
            userId: input.userId,
            entityType: "householdMember",
            entityId: invite.householdId,
            action: "accept_household_invite",
            afterJson: { role: invite.role },
          },
        });
      });

      return { householdId: invite.householdId };
    },

    async changeRole(input: {
      actorUserId: string;
      householdId: string;
      memberUserId: string;
      role: Exclude<HouseholdRole, "OWNER">;
    }): Promise<void> {
      const actorMember = await prisma.householdMember.findUnique({
        where: {
          householdId_userId: {
            householdId: input.householdId,
            userId: input.actorUserId,
          },
        },
      });

      const targetMember = await prisma.householdMember.findUnique({
        where: {
          householdId_userId: {
            householdId: input.householdId,
            userId: input.memberUserId,
          },
        },
      });

      if (!actorMember || !targetMember) {
        throw new HouseholdPermissionError("Membro não encontrado na família.");
      }

      if (!canManageMembers(actorMember.role, targetMember.role)) {
        throw new HouseholdPermissionError("Permissão insuficiente para alterar o papel deste membro.");
      }

      await prisma.$transaction(async (tx) => {
        await tx.householdMember.update({
          where: {
            householdId_userId: {
              householdId: input.householdId,
              userId: input.memberUserId,
            },
          },
          data: { role: input.role },
        });

        await tx.auditLog.create({
          data: {
            userId: input.actorUserId,
            entityType: "householdMember",
            entityId: input.householdId,
            action: "change_household_member_role",
            beforeJson: { role: targetMember.role },
            afterJson: { targetUserId: input.memberUserId, newRole: input.role },
          },
        });
      });
    },

    async removeMember(input: {
      actorUserId: string;
      householdId: string;
      memberUserId: string;
    }): Promise<void> {
      const actorMember = await prisma.householdMember.findUnique({
        where: {
          householdId_userId: {
            householdId: input.householdId,
            userId: input.actorUserId,
          },
        },
      });

      const targetMember = await prisma.householdMember.findUnique({
        where: {
          householdId_userId: {
            householdId: input.householdId,
            userId: input.memberUserId,
          },
        },
      });

      if (!actorMember || !targetMember) {
        throw new HouseholdPermissionError("Membro não encontrado na família.");
      }

      const isSelfLeave = input.actorUserId === input.memberUserId;

      if (isSelfLeave) {
        if (targetMember.role === HouseholdRole.OWNER) {
          throw new HouseholdPermissionError("O OWNER não pode remover a si mesmo da família.");
        }
      } else if (!canManageMembers(actorMember.role, targetMember.role)) {
        throw new HouseholdPermissionError("Permissão insuficiente para remover este membro.");
      }

      await prisma.$transaction(async (tx) => {
        await tx.householdMember.delete({
          where: {
            householdId_userId: {
              householdId: input.householdId,
              userId: input.memberUserId,
            },
          },
        });

        await tx.auditLog.create({
          data: {
            userId: input.actorUserId,
            entityType: "householdMember",
            entityId: input.householdId,
            action: "remove_household_member",
            afterJson: { removedUserId: input.memberUserId },
          },
        });
      });
    },
  };
}
