import { z } from "zod";

export const linkMerchantAliasSchema = z.object({
  merchantName: z.string().trim().min(1).max(100),
  rawDescription: z.string().trim().min(1).max(255),
  householdId: z.string().trim().nullable().optional(),
}).strict();
