import { z } from "zod";
import { DebtMethod } from "@prisma/client";

export const createDebtAccountSchema = z.object({
  name: z.string().trim().min(1, "Nome da dívida é obrigatório."),
  creditor: z.string().trim().min(1, "Credor é obrigatório."),
  principalAmount: z.number().positive("Valor do principal deve ser positivo."),
  monthlyInterestRate: z.number().min(0, "Taxa de juros não pode ser negativa.").optional(),
  method: z.nativeEnum(DebtMethod).default(DebtMethod.MANUAL),
  startDate: z.coerce.date(),
});

export const recordDebtPaymentSchema = z.object({
  debtAccountId: z.string().trim().min(1, "ID da dívida é obrigatório."),
  sourceAccountId: z.string().trim().min(1, "Conta bancária de pagamento é obrigatória."),
  paymentAmount: z.number().positive("Valor total pago deve ser positivo."),
  interestAmount: z.number().min(0).default(0),
  penaltyAmount: z.number().min(0).default(0),
  feeAmount: z.number().min(0).default(0),
  date: z.coerce.date(),
  description: z.string().trim().min(1, "Descrição é obrigatória."),
});
