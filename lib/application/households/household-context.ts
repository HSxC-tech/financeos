import { HouseholdRole, AccountVisibility } from "@prisma/client";

export type FinancialContext = {
  actorUserId: string;
  householdId?: string;
};

export type AccountAccess = {
  readableAccountIds: string[];
  writableAccountIds: string[];
};

export function resolveAccountAccessRule(params: {
  accountUserId: string;
  accountVisibility: AccountVisibility;
  accountHouseholdId: string | null;
  actorUserId: string;
  actorHouseholdRole: HouseholdRole | null;
}): { read: boolean; write: boolean } {
  const isOwner = params.accountUserId === params.actorUserId;

  if (isOwner) {
    return { read: true, write: true };
  }

  if (
    params.accountVisibility === AccountVisibility.HOUSEHOLD &&
    params.accountHouseholdId &&
    params.actorHouseholdRole
  ) {
    const canRead = true;
    const canWrite = params.actorHouseholdRole !== HouseholdRole.VIEWER;
    return { read: canRead, write: canWrite };
  }

  return { read: false, write: false };
}
