import { z } from "zod";

export const createTransferSchema = z.object({
  sourceAccountId: z.string().trim().min(1).max(120),
  destinationAccountId: z.string().trim().min(1).max(120),
  amount: z.coerce.number().finite().positive(),
  date: z.coerce.date(),
  description: z.string().trim().min(1).max(500),
}).refine((value) => value.sourceAccountId !== value.destinationAccountId, { message: "As contas devem ser diferentes.", path: ["destinationAccountId"] });
