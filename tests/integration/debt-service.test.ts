import { test } from "node:test";
import assert from "node:assert/strict";
import { prisma } from "@/lib/db/prisma";
import { AccountType, TransactionType } from "@prisma/client";
import { createDebtService } from "@/lib/application/debts/debt-service";
import { createAccountService } from "@/lib/application/accounts/account-service";
import { AnalyticsService } from "@/lib/analytics/service";

const debtService = createDebtService(prisma);
const accountService = createAccountService(prisma);
const analyticsService = new AnalyticsService(prisma);

test("REAL-012: Gestão de dívidas, amortização de principal e decomposição de encargos", async () => {
  const timestamp = Date.now();
  const userId = `debt_user_${timestamp}`;

  await prisma.appUser.create({ data: { id: userId } });

  const bankAcc = await accountService.create({
    userId,
    name: "Conta Salário",
    type: AccountType.CHECKING,
    currency: "BRL",
    initialBalance: 10000,
  });

  // 1. Criar registro de dívida manual de R$ 100.000,00
  const debt = await debtService.createDebtAccount({
    actorUserId: userId,
    name: "Financiamento Imobiliário",
    creditor: "Banco Real",
    principalAmount: 100000,
    startDate: new Date("2026-01-01T12:00:00Z"),
  });

  assert.equal(debt.currentPrincipal.toString(), "100000");

  // 2. Registrar pagamento de R$ 5.000,00 (100 taxa + 200 multa + 700 juros = 1000 encargos, 4000 principal)
  const paymentRes = await debtService.recordPayment({
    actorUserId: userId,
    debtAccountId: debt.id,
    sourceAccountId: bankAcc.id,
    paymentAmount: 5000,
    feeAmount: 100,
    penaltyAmount: 200,
    interestAmount: 700,
    date: new Date("2026-08-10T12:00:00Z"),
    description: "Parcela 01 Financiamento",
  });

  assert.equal(paymentRes.principalPaid, "4000.00");
  assert.equal(paymentRes.financialChargePaid, "1000.00");
  assert.equal(paymentRes.remainingDebt, "96000.00");

  // 3. Verificar saldo bancário e transação gerada
  const updatedAcc = await prisma.account.findUnique({ where: { id: bankAcc.id } });
  assert.equal(updatedAcc?.currentBalance.toString(), "5000"); // 10000 - 5000

  const tx = await prisma.transaction.findUnique({ where: { id: paymentRes.transactionId } });
  assert.equal(tx?.type, TransactionType.DEBT_PAYMENT);
  assert.equal(tx?.principalAmount?.toString(), "4000");
  assert.equal(tx?.financialChargeAmount?.toString(), "1000");

  // 4. Testar decomposição nos relatórios de analytics (apenas R$ 1.000 entra em despesa real)
  const analytics = await analyticsService.analyze({
    userId,
    startDate: "2026-08-01",
    endDate: "2026-08-31",
    granularity: "monthly",
  });

  assert.equal(analytics.totals.expenses, 1000);

  // Limpeza
  await prisma.appUser.delete({ where: { id: userId } });
});
