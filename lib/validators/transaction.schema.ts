import { z } from "zod";
import { Direction, TransactionType } from "@prisma/client";

export const createTransactionSchema = z.object({
  accountId: z.string().min(1),
  categoryId: z.string().optional().nullable(),
  type: z.nativeEnum(TransactionType).optional().nullable(),
  direction: z.nativeEnum(Direction).optional().nullable(),
  amount: z.coerce.number().refine((val) => !Number.isNaN(val), { message: "Valor inválido" }).refine((val) => val !== 0, { message: "Valor não pode ser zero" }),
  date: z.coerce.date(),
  description: z.string().min(2).max(240),
  notes: z.string().max(1000).optional().nullable(),
});

export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;
