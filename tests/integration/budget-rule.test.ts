import { test } from "node:test";
import assert from "node:assert/strict";
import { prisma } from "@/lib/db/prisma";
import { AccountType, TransactionType, Direction, BudgetCadence } from "@prisma/client";
import { createIncomeProfileService } from "@/lib/application/planning/income-profile-service";
import { resolveBudgetLimit } from "@/lib/application/planning/budget-rule-service";
import { createAccountService } from "@/lib/application/accounts/account-service";
import { createLedgerMutationService } from "@/lib/application/transactions/ledger-mutation-service";

const incomeService = createIncomeProfileService(prisma);
const accountService = createAccountService(prisma);
const ledgerService = createLedgerMutationService(prisma);

test("REAL-010: Perfil de Renda, Regra de Orçamento e Resolução determinística", async () => {
  const timestamp = Date.now();
  const userId = `budget_user_${timestamp}`;

  await prisma.appUser.create({ data: { id: userId } });
  const acc = await accountService.create({ userId, name: "Conta Teste", type: AccountType.CHECKING, currency: "BRL", initialBalance: 5000 });

  const cat = await prisma.category.create({
    data: { userId, name: "Alimentação", kind: "EXPENSE" },
  });

  // 1. Configurar renda base manual de R$ 5.000,00
  const incomeProfile = await incomeService.setIncomeProfile({
    scope: { userId },
    manualAmount: 5000,
  });

  assert.ok(incomeProfile);
  assert.equal(incomeProfile.manualAmount?.toString(), "5000");

  // 2. Resolver limite de 20% da renda base (R$ 1.000,00)
  const resolvedLimit = resolveBudgetLimit({ income: incomeProfile.manualAmount!.toString(), percentage: 20 });
  assert.equal(resolvedLimit.toFixed(2), "1000.00");

  // 3. Persistir a regra de orçamento para a categoria Alimentação
  const rule = await prisma.budgetRule.create({
    data: {
      scopeKey: `user:${userId}`,
      ownerUserId: userId,
      categoryId: cat.id,
      cadence: BudgetCadence.MONTHLY,
      percentage: 20,
      startsAt: new Date("2026-06-01T00:00:00Z"),
    },
  });

  assert.ok(rule);

  // 4. Lançar despesa de R$ 400,00 na categoria
  await ledgerService.createTransaction({
    userId,
    accountId: acc.id,
    categoryId: cat.id,
    type: TransactionType.EXPENSE,
    direction: Direction.OUT,
    amount: 400,
    date: new Date("2026-06-15T12:00:00Z"),
    description: "Supermercado",
    source: "test",
  });

  // Calcular gasto acumulado no período
  const aggr = await prisma.transaction.aggregate({
    where: { userId, categoryId: cat.id, deletedAt: null, isTransfer: false, isRefund: false },
    _sum: { amount: true },
  });

  const actualAmount = aggr._sum.amount ? Number(aggr._sum.amount.toString()) : 0;
  assert.equal(actualAmount, 400);

  const remaining = Number(resolvedLimit) - actualAmount;
  assert.equal(remaining, 600);

  // Limpeza
  await prisma.appUser.delete({ where: { id: userId } });
});
