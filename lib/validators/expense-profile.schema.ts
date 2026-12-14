import { ExpenseNecessity, ExpenseVariability } from "@prisma/client";
import { z } from "zod";

export const setExpenseProfileSchema = z
  .object({
    categoryId: z.string().trim().nullable().optional(),
    merchantId: z.string().trim().nullable().optional(),
    necessity: z.nativeEnum(ExpenseNecessity).optional(),
    variability: z.nativeEnum(ExpenseVariability).optional(),
    financialCharge: z.boolean().optional(),
  })
  .refine((data) => Boolean(data.categoryId) !== Boolean(data.merchantId), {
    message: "Informe exatamente um alvo: ou categoryId ou merchantId.",
  });
