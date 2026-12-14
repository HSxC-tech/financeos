import { PrismaClient, Prisma, InvoiceStatus, AccountType, TransactionType, Direction } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { resolveInvoiceMonth, splitInstallments, getNextInvoiceMonth } from "./billing-cycle";
import { createLedgerMutationService } from "@/lib/application/transactions/ledger-mutation-service";
import { createTransferService } from "@/lib/application/transfers/transfer-service";

export class CreditCardServiceError extends Error {
  constructor(message = "Operação de cartão inválida.") {
    super(message);
    this.name = "CreditCardServiceError";
  }
}

export function createCreditCardService(client: PrismaClient = prisma) {
  const ledgerService = createLedgerMutationService(client);
  const transferService = createTransferService(client);

  return {
    configureProfile: async (input: {
      actorUserId: string;
      accountId: string;
      closingDay: number;
      dueDay: number;
      limit: number;
    }) => {
      const account = await client.account.findFirst({
        where: { id: input.accountId, userId: input.actorUserId, deletedAt: null },
      });

      if (!account || account.type !== AccountType.CREDIT_CARD) {
        throw new CreditCardServiceError("Conta informada não é um cartão de crédito válido.");
      }

      if (input.closingDay < 1 || input.closingDay > 28 || input.dueDay < 1 || input.dueDay > 28) {
        throw new CreditCardServiceError("Dias de fechamento e vencimento devem estar entre 1 e 28.");
      }

      return client.creditCardProfile.upsert({
        where: { accountId: input.accountId },
        update: {
          closingDay: input.closingDay,
          dueDay: input.dueDay,
          limit: new Prisma.Decimal(input.limit),
        },
        create: {
          accountId: input.accountId,
          closingDay: input.closingDay,
          dueDay: input.dueDay,
          limit: new Prisma.Decimal(input.limit),
        },
      });
    },

    createPurchase: async (input: {
      actorUserId: string;
      accountId: string;
      date: Date;
      description: string;
      amount: number;
      installments: number;
      categoryId?: string;
    }) => {
      const profile = await client.creditCardProfile.findUnique({
        where: { accountId: input.accountId },
      });

      if (!profile) {
        throw new CreditCardServiceError("Cartão de crédito não configurado.");
      }

      const totalCents = Math.round(input.amount * 100);
      const installmentSplits = splitInstallments(totalCents, input.installments);

      // Criar transação de despesa total no ledger
      const tx = await ledgerService.createTransaction({
        userId: input.actorUserId,
        accountId: input.accountId,
        categoryId: input.categoryId,
        type: TransactionType.EXPENSE,
        direction: Direction.OUT,
        amount: input.amount,
        date: input.date,
        description: input.description,
        source: "credit_card",
      });

      const purchase = await client.creditCardPurchase.create({
        data: {
          transactionId: tx.id,
          totalAmount: new Prisma.Decimal(input.amount),
          installmentCount: input.installments,
        },
      });

      let currentInvoiceMonth = resolveInvoiceMonth({
        purchaseDate: input.date,
        closingDay: profile.closingDay,
      });

      const installmentRecords = [];

      for (let i = 0; i < installmentSplits.length; i++) {
        const instAmount = new Prisma.Decimal(installmentSplits[i] / 100);
        const inst = await client.creditCardInstallment.create({
          data: {
            purchaseId: purchase.id,
            number: i + 1,
            amount: instAmount,
            invoiceMonth: currentInvoiceMonth,
          },
        });

        installmentRecords.push(inst);

        // Garantir registro da fatura
        const [year, month] = currentInvoiceMonth.split("-").map(Number);
        const dueDate = new Date(Date.UTC(year, month - 1, profile.dueDay, 12, 0, 0));

        await client.creditCardInvoice.upsert({
          where: { accountId_month: { accountId: input.accountId, month: currentInvoiceMonth } },
          update: {},
          create: {
            accountId: input.accountId,
            month: currentInvoiceMonth,
            dueDate,
            status: InvoiceStatus.OPEN,
          },
        });

        currentInvoiceMonth = getNextInvoiceMonth(currentInvoiceMonth);
      }

      return {
        purchaseId: purchase.id,
        transactionId: tx.id,
        installmentIds: installmentRecords.map((r) => r.id),
      };
    },

    payInvoice: async (input: {
      actorUserId: string;
      invoiceId: string;
      sourceAccountId: string;
      amount: number;
      idempotencyKey: string;
    }) => {
      const invoice = await client.creditCardInvoice.findUnique({
        where: { id: input.invoiceId },
      });

      if (!invoice) {
        throw new CreditCardServiceError("Fatura não encontrada.");
      }

      // Efetuar transferência pareada neutra da conta de pagamento para o cartão
      const transfer = await transferService.create({
        userId: input.actorUserId,
        sourceAccountId: input.sourceAccountId,
        destinationAccountId: invoice.accountId,
        amount: input.amount,
        date: new Date(),
        description: `Pagamento de Fatura ${invoice.month}`,
        idempotencyKey: input.idempotencyKey,
      });

      const newPaid = Number(invoice.paidAmount.toString()) + input.amount;
      const paidDecimal = new Prisma.Decimal(newPaid);

      const status = InvoiceStatus.PAID;

      await client.creditCardInvoice.update({
        where: { id: invoice.id },
        data: {
          paidAmount: paidDecimal,
          status,
          closedAt: new Date(),
        },
      });

      return { transferGroupId: transfer.groupId, invoiceId: invoice.id };
    },
  };
}
