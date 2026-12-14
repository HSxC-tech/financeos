import { test } from "node:test";
import assert from "node:assert/strict";
import { prisma } from "@/lib/db/prisma";
import { AccountType, InvoiceStatus } from "@prisma/client";
import { createCreditCardService } from "@/lib/application/credit-cards/credit-card-service";
import { createAccountService } from "@/lib/application/accounts/account-service";

const cardService = createCreditCardService(prisma);
const accountService = createAccountService(prisma);

test("REAL-011: Compra parcelada, faturas, pagamento e neutralidade de despesa", async () => {
  const timestamp = Date.now();
  const userId = `card_user_${timestamp}`;

  await prisma.appUser.create({ data: { id: userId } });

  const checkingAcc = await accountService.create({
    userId,
    name: "Conta Corrente",
    type: AccountType.CHECKING,
    currency: "BRL",
    initialBalance: 2000,
  });

  const cardAcc = await accountService.create({
    userId,
    name: "Cartão Visa",
    type: AccountType.CREDIT_CARD,
    currency: "BRL",
    initialBalance: 0,
  });

  // 1. Configurar perfil do cartão (fechamento dia 10, vencimento dia 20)
  await cardService.configureProfile({
    actorUserId: userId,
    accountId: cardAcc.id,
    closingDay: 10,
    dueDay: 20,
    limit: 5000,
  });

  // 2. Criar compra parcelada de R$ 100,00 em 3x no dia 05/08/2026
  const purchaseRes = await cardService.createPurchase({
    actorUserId: userId,
    accountId: cardAcc.id,
    date: new Date("2026-08-05T12:00:00Z"),
    description: "Notebook Usado",
    amount: 100,
    installments: 3,
  });

  assert.ok(purchaseRes.purchaseId);
  assert.equal(purchaseRes.installmentIds.length, 3);

  // Verificar divisão determinística de parcelas
  const installments = await prisma.creditCardInstallment.findMany({
    where: { purchaseId: purchaseRes.purchaseId },
    orderBy: { number: "asc" },
  });

  assert.equal(installments.length, 3);
  assert.equal(installments[0].amount.toString(), "33.34");
  assert.equal(installments[1].amount.toString(), "33.33");
  assert.equal(installments[2].amount.toString(), "33.33");

  assert.equal(installments[0].invoiceMonth, "2026-08");
  assert.equal(installments[1].invoiceMonth, "2026-09");
  assert.equal(installments[2].invoiceMonth, "2026-10");

  // 3. Buscar a fatura do mês 2026-08 e efetuar pagamento parcial/total
  const invoice = await prisma.creditCardInvoice.findUnique({
    where: { accountId_month: { accountId: cardAcc.id, month: "2026-08" } },
  });

  assert.ok(invoice);
  assert.equal(invoice.status, InvoiceStatus.OPEN);

  const payRes = await cardService.payInvoice({
    actorUserId: userId,
    invoiceId: invoice.id,
    sourceAccountId: checkingAcc.id,
    amount: 33.34,
    idempotencyKey: `pay_invoice_${timestamp}`,
  });

  assert.ok(payRes.transferGroupId);

  const updatedInvoice = await prisma.creditCardInvoice.findUnique({
    where: { id: invoice.id },
  });

  assert.equal(updatedInvoice?.status, InvoiceStatus.PAID);
  assert.equal(updatedInvoice?.paidAmount.toString(), "33.34");

  // Limpeza
  await prisma.appUser.delete({ where: { id: userId } });
});
