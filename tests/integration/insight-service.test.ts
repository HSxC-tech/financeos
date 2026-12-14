import { test } from "node:test";
import assert from "node:assert/strict";
import { prisma } from "@/lib/db/prisma";
import { AccountType, TransactionType, Direction } from "@prisma/client";
import { createInsightService } from "@/lib/application/insights/insight-service";
import { createAccountService } from "@/lib/application/accounts/account-service";
import { createLedgerMutationService } from "@/lib/application/transactions/ledger-mutation-service";

const insightService = createInsightService(prisma);
const accountService = createAccountService(prisma);
const ledgerService = createLedgerMutationService(prisma);

test("REAL-009: Motor de vazamentos, rastreabilidade e isolamento por escopo", async () => {
  const timestamp = Date.now();
  const userIdA = `insight_user_a_${timestamp}`;
  const userIdB = `insight_user_b_${timestamp}`;

  await prisma.appUser.createMany({ data: [{ id: userIdA }, { id: userIdB }] });

  const accA = await accountService.create({ userId: userIdA, name: "Conta A", type: AccountType.CHECKING, currency: "BRL", initialBalance: 5000 });
  const accB = await accountService.create({ userId: userIdB, name: "Conta B", type: AccountType.CHECKING, currency: "BRL", initialBalance: 5000 });

  // User A: 9 compras pequenas de R$ 30 no período atual (junho/2026)
  const currentStart = new Date("2026-06-01T00:00:00Z");
  const currentEnd = new Date("2026-06-30T23:59:59Z");

  for (let i = 1; i <= 9; i++) {
    await ledgerService.createTransaction({
      userId: userIdA,
      accountId: accA.id,
      type: TransactionType.EXPENSE,
      direction: Direction.OUT,
      amount: 30,
      date: new Date(`2026-06-0${i}T12:00:00Z`),
      description: `Café da manhã ${i}`,
      source: "test",
    });
  }

  // User B: transação gigante que NÃO pode vazar para User A
  const txB = await ledgerService.createTransaction({
    userId: userIdB,
    accountId: accB.id,
    type: TransactionType.EXPENSE,
    direction: Direction.OUT,
    amount: 10000,
    date: new Date("2026-06-15T12:00:00Z"),
    description: "Compra Gigante B",
    source: "test",
  });

  // Executar busca de insights para User A
  const insightsA = await insightService.getMoneyLeakInsights({ userId: userIdA }, { start: currentStart, end: currentEnd });

  assert.ok(insightsA.length >= 1);
  const sfInsight = insightsA.find((i) => i.kind === "SMALL_FREQUENT");
  assert.ok(sfInsight);

  // Garantir que a transação de User B NÃO está nos transactionIds de User A
  assert.equal(sfInsight.transactionIds.includes(txB.id), false);

  // Limpeza
  await prisma.appUser.deleteMany({ where: { id: { in: [userIdA, userIdB] } } });
});
