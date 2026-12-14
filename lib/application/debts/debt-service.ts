import { PrismaClient, Prisma, DebtMethod, DebtStatus, TransactionType, Direction, ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { allocateDebtPayment } from "./debt-calculations";
import { createLedgerTransaction } from "@/lib/finance/transactions";
import { auditLogWithClient } from "@/lib/security/audit";

export class DebtServiceError extends Error {
  constructor(message = "Operação de dívida inválida.") {
    super(message);
    this.name = "DebtServiceError";
  }
}

export function createDebtService(client: PrismaClient = prisma) {
  return {
    createDebtAccount: async (input: {
      actorUserId: string;
      householdId?: string;
      name: string;
      creditor: string;
      principalAmount: number;
      monthlyInterestRate?: number;
      method?: DebtMethod;
      startDate: Date;
    }) => {
      const scopeKey = input.householdId ? `household:${input.householdId}` : `user:${input.actorUserId}`;

      const debt = await client.debtAccount.create({
        data: {
          scopeKey,
          householdId: input.householdId ?? null,
          ownerUserId: input.actorUserId,
          name: input.name,
          creditor: input.creditor,
          initialPrincipal: new Prisma.Decimal(input.principalAmount),
          currentPrincipal: new Prisma.Decimal(input.principalAmount),
          monthlyInterestRate: input.monthlyInterestRate ? new Prisma.Decimal(input.monthlyInterestRate) : null,
          method: input.method ?? DebtMethod.MANUAL,
          startDate: input.startDate,
          status: DebtStatus.ACTIVE,
        },
      });

      await auditLogWithClient(client, {
        userId: input.actorUserId,
        entityType: "debt_account",
        entityId: debt.id,
        action: "create",
        afterJson: debt,
        source: "debts",
      });

      return debt;
    },

    recordPayment: async (input: {
      actorUserId: string;
      debtAccountId: string;
      sourceAccountId: string;
      paymentAmount: number;
      interestAmount?: number;
      penaltyAmount?: number;
      feeAmount?: number;
      date: Date;
      description: string;
    }) => {
      const debt = await client.debtAccount.findUnique({
        where: { id: input.debtAccountId },
      });

      if (!debt || debt.status !== DebtStatus.ACTIVE) {
        throw new DebtServiceError("Dívida não encontrada ou já quitada.");
      }

      const paymentCents = Math.round(input.paymentAmount * 100);
      const interestCents = Math.round((input.interestAmount ?? 0) * 100);
      const penaltyCents = Math.round((input.penaltyAmount ?? 0) * 100);
      const feeCents = Math.round((input.feeAmount ?? 0) * 100);
      const principalDueCents = Math.round(Number(debt.currentPrincipal.toString()) * 100);

      const allocation = allocateDebtPayment({
        paymentCents,
        feeCents,
        penaltyCents,
        interestCents,
        principalDueCents,
      });

      const principalPaid = allocation.principalCents / 100;
      const financialChargePaid = (allocation.feeCents + allocation.penaltyCents + allocation.interestCents) / 100;

      return client.$transaction(async (tx) => {
        const transaction = await createLedgerTransaction(tx, {
          userId: input.actorUserId,
          accountId: input.sourceAccountId,
          type: TransactionType.DEBT_PAYMENT,
          direction: Direction.OUT,
          amount: input.paymentAmount,
          date: input.date,
          description: input.description,
          source: "debts",
          reviewStatus: ReviewStatus.REVIEWED,
          debtAccountId: debt.id,
          principalAmount: new Prisma.Decimal(principalPaid),
          financialChargeAmount: new Prisma.Decimal(financialChargePaid),
        });

        const newPrincipalCents = principalDueCents - allocation.principalCents;
        const newPrincipalDecimal = new Prisma.Decimal(newPrincipalCents / 100);
        const newStatus = newPrincipalCents <= 0 ? DebtStatus.PAID : DebtStatus.ACTIVE;

        await tx.debtAccount.update({
          where: { id: debt.id },
          data: {
            currentPrincipal: newPrincipalDecimal,
            status: newStatus,
          },
        });

        await auditLogWithClient(tx, {
          userId: input.actorUserId,
          entityType: "debt_account",
          entityId: debt.id,
          action: "payment",
          afterJson: {
            paymentAmount: input.paymentAmount,
            principalPaid,
            financialChargePaid,
            remainingPrincipal: newPrincipalCents / 100,
          },
          source: "debts",
        });

        return {
          transactionId: transaction.id,
          principalPaid: principalPaid.toFixed(2),
          financialChargePaid: financialChargePaid.toFixed(2),
          remainingDebt: (newPrincipalCents / 100).toFixed(2),
        };
      });
    },

    listDebts: async (userId: string) => {
      return client.debtAccount.findMany({
        where: { ownerUserId: userId },
        orderBy: { createdAt: "desc" },
      });
    },
  };
}
