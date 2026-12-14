import { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

type AuditClient = Pick<PrismaClient, "auditLog"> | Pick<Prisma.TransactionClient, "auditLog">;

export async function auditLog(input: {
  userId: string;
  entityType: string;
  entityId: string;
  action: string;
  beforeJson?: unknown;
  afterJson?: unknown;
  source?: string;
}) {
  await auditLogWithClient(prisma, input);
}

export async function auditLogWithClient(
  client: AuditClient,
  input: {
    userId: string;
    entityType: string;
    entityId: string;
    action: string;
    beforeJson?: unknown;
    afterJson?: unknown;
    source?: string;
  },
) {
  await client.auditLog.create({
    data: {
      userId: input.userId,
      entityType: input.entityType,
      entityId: input.entityId,
      action: input.action,
      beforeJson: serializeAuditJson(input.beforeJson),
      afterJson: serializeAuditJson(input.afterJson),
      source: input.source || "app",
    },
  });
}

function serializeAuditJson(value: unknown) {
  if (value === undefined) return undefined;
  return JSON.parse(JSON.stringify(value));
}
