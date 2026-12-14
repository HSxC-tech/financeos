import { BudgetCadence } from "@prisma/client";
import { z } from "zod";

export const setIncomeProfileSchema = z
  .object({
    sourceCategoryId: z.string().trim().nullable().optional(),
    manualAmount: z.number().positive().nullable().optional(),
  })
  .refine((data) => Boolean(data.sourceCategoryId) !== Boolean(data.manualAmount), {
    message: "Informe exatamente uma origem de renda: categoria de receita OU valor manual.",
  });

export const setBudgetRuleSchema = z
  .object({
    categoryId: z.string().trim().min(1, "Categoria é obrigatória."),
    cadence: z.nativeEnum(BudgetCadence).default(BudgetCadence.MONTHLY),
    fixedAmount: z.number().positive().nullable().optional(),
    percentage: z.number().min(0.01).max(100).nullable().optional(),
  })
  .refine((data) => Boolean(data.fixedAmount) !== Boolean(data.percentage), {
    message: "Escolha exatamente uma forma de limite: valor fixo OU percentual sobre a renda.",
  });
