import { test } from "node:test";
import assert from "node:assert/strict";
import { prisma } from "@/lib/db/prisma";
import { AccountType, TransactionType, Direction, RecurrenceStatus } from "@prisma/client";
import { createRecurrenceService } from "@/lib/application/recurrence/recurrence-service";
import { createAccountService } from "@/lib/application/accounts/account-service";
import { createLedgerMutationService } from "@/lib/application/transactions/ledger-mutation-service";

const recurrenceService = createRecurrenceService(prisma);
const accountService = createAccountService(prisma);
const ledgerService = createLedgerMutationService(prisma);

test("REAL-007: Detecção determinística e gestão de padrões de recorrência", async () => {
  const timestamp = Date.now();
  const userId = `recurrence_user_${timestamp}`;

  await prisma.appUser.create({ data: { id: userId } });
  const acc = await accountService.create({ userId, name: "Conta Principal", type: AccountType.CHECKING, currency: "BRL", initialBalance: 1000 });

  // 1. Criar 3 transações mensais de assinatura Netflix
  await ledgerService.createTransaction({
    userId,
    accountId: acc.id,
    type: TransactionType.EXPENSE,
    direction: Direction.OUT,
    amount: 55.9,
    date: new Date("2026-01-10T12:00:00Z"),
    description: "NETFLIX ASSINATURA",
    source: "test",
  });

  await ledgerService.createTransaction({
    userId,
    accountId: acc.id,
    type: TransactionType.EXPENSE,
    direction: Direction.OUT,
    amount: 55.9,
    date: new Date("2026-02-10T12:00:00Z"),
    description: "NETFLIX ASSINATURA",
    source: "test",
  });

  await ledgerService.createTransaction({
    userId,
    accountId: acc.id,
    type: TransactionType.EXPENSE,
    direction: Direction.OUT,
    amount: 55.9,
    date: new Date("2026-03-11T12:00:00Z"),
    description: "NETFLIX ASSINATURA",
    source: "test",
  });

  // Count inicial de transações
  const initialTxCount = await prisma.transaction.count({ where: { userId } });
  assert.equal(initialTxCount, 3);

  // 2. Executar scan de recorrências
  const patterns = await recurrenceService.scanAndDetect({ userId });
  assert.ok(patterns.length >= 1);

  const pattern = patterns[0];
  assert.equal(pattern.status, RecurrenceStatus.CANDIDATE);
  assert.equal(pattern.cadence, "MONTHLY");
  assert.equal(Number(pattern.medianAmount), 55.9);

  // Garantir que NENHUMA transação futura foi criada silenciosamente
  const finalTxCount = await prisma.transaction.count({ where: { userId } });
  assert.equal(finalTxCount, 3);

  // 3. Confirmar candidato -> transição para CONFIRMED com audit log
  const confirmed = await recurrenceService.updatePatternStatus({
    scope: { userId },
    patternId: pattern.id,
    status: RecurrenceStatus.CONFIRMED,
  });
  assert.equal(confirmed.status, RecurrenceStatus.CONFIRMED);

  const auditCount = await prisma.auditLog.count({
    where: { userId, entityType: "recurrencePattern", entityId: pattern.id, action: "status_confirmed" },
  });
  assert.equal(auditCount, 1);

  // 4. Reverter status para REJECTED -> totalmente auditável e reversível
  const rejected = await recurrenceService.updatePatternStatus({
    scope: { userId },
    patternId: pattern.id,
    status: RecurrenceStatus.REJECTED,
  });
  assert.equal(rejected.status, RecurrenceStatus.REJECTED);

  // Limpeza
  await prisma.appUser.delete({ where: { id: userId } });
});
