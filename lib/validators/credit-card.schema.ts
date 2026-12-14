import { z } from "zod";

export const configureCreditCardProfileSchema = z.object({
  accountId: z.string().trim().min(1, "Conta de cartão é obrigatória."),
  closingDay: z.number().int().min(1).max(28, "Dia de fechamento deve estar entre 1 e 28."),
  dueDay: z.number().int().min(1).max(28, "Dia de vencimento deve estar entre 1 e 28."),
  limit: z.number().positive("Limite do cartão deve ser positivo."),
});

export const createCreditCardPurchaseSchema = z.object({
  accountId: z.string().trim().min(1, "Conta de cartão é obrigatória."),
  date: z.coerce.date(),
  description: z.string().trim().min(1, "Descrição é obrigatória."),
  amount: z.number().positive("Valor total deve ser positivo."),
  installments: z.number().int().min(1).max(48, "Quantidade de parcelas deve ser entre 1 e 48."),
  categoryId: z.string().trim().optional(),
});
