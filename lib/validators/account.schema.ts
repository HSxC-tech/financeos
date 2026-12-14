import { AccountType, AccountVisibility } from "@prisma/client";
import { z } from "zod";

const accountName = z.string().trim().min(1).max(80);

export const createAccountSchema = z.object({
  name: accountName,
  type: z.nativeEnum(AccountType),
  currency: z.string().trim().length(3).transform((value) => value.toUpperCase()),
  initialBalance: z.coerce.number().finite().min(-99_999_999_999.99).max(99_999_999_999.99),
  visibility: z.nativeEnum(AccountVisibility).optional(),
  householdId: z.string().trim().nullable().optional(),
}).strict();

export const renameAccountSchema = z.object({
  name: accountName,
  visibility: z.nativeEnum(AccountVisibility).optional(),
  householdId: z.string().trim().nullable().optional(),
}).strict();

export const archiveAccountSchema = z.object({ archived: z.literal(true) }).strict();
