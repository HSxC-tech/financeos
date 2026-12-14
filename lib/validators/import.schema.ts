import { TransactionType } from "@prisma/client";
import { z } from "zod";

const column = z.string().trim().min(1).max(120);
export const csvMappingSchema = z.object({ date: column, description: column, amount: column.optional(), debit: column.optional(), credit: column.optional(), history: column.optional(), balance: column.optional() }).strict().refine((value) => Boolean(value.amount || value.debit || value.credit), "Map amount or debit/credit");
export const importRowReviewSchema = z.object({ parsedDate: z.coerce.date().optional(), parsedDescription: z.string().trim().min(1).max(500).optional(), parsedAmount: z.coerce.number().finite().refine((value) => value !== 0).optional(), suggestedCategoryId: z.string().cuid().nullable().optional(), suggestedType: z.nativeEnum(TransactionType).nullable().optional(), included: z.boolean().optional(), ignored: z.boolean().optional(), duplicateOverride: z.boolean().optional() }).strict();
