import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { Direction, PrismaClient, TransactionStatus, TransactionType } from "@prisma/client";
import { createTransferService, TransferServiceError } from "@/lib/application/transfers/transfer-service";
import { AccountScopeError, resolveAccountScope } from "@/lib/finance/account-scope";
import { calculateMonthlySummary } from "@/lib/finance/calculations";

const prisma = new PrismaClient();
const id = `acc004-${randomUUID()}`;
const userId = `${id}-user`;
const externalUserId = `${id}-external`;
let sourceId = "";
let destinationId = "";
let externalAccountId = "";

async function scopedSummary(accountIds?: string[]) {
  const ids = await resolveAccountScope(prisma, { userId, accountIds });
  const transactions = await prisma.transaction.findMany({
    where: { userId, accountId: { in: ids }, competenceMonth: "2026-07", deletedAt: null },
    select: { type: true, direction: true, amount: true, status: true, isTransfer: true, isInvestment: true, isGoalContribution: true, isRefund: true },
  });
  return calculateMonthlySummary(transactions);
}

test.before(async () => {
  const user = await prisma.appUser.create({
    data: { id: userId, accounts: { create: [
      { name: "Origem", type: "CHECKING", initialBalance: 100, currentBalance: 100 },
      { name: "Destino", type: "SAVINGS", initialBalance: 25, currentBalance: 25 },
    ] } },
    include: { accounts: true },
  });
  sourceId = user.accounts.find((account) => account.name === "Origem")!.id;
  destinationId = user.accounts.find((account) => account.name === "Destino")!.id;
  const external = await prisma.appUser.create({ data: { id: externalUserId, accounts: { create: { name: "Externa", type: "CHECKING" } } }, include: { accounts: true } });
  externalAccountId = external.accounts[0].id;
});

test.after(async () => { await prisma.appUser.delete({ where: { id: userId } }); await prisma.appUser.delete({ where: { id: externalUserId } }); await prisma.$disconnect(); });

test("transferências respeitam o escopo da conta sem alterar indicadores financeiros", async () => {
  const transfer = await createTransferService(prisma).create({ userId, sourceAccountId: sourceId, destinationAccountId: destinationId, amount: 40, date: new Date("2026-07-15T12:00:00Z"), description: "Reserva", idempotencyKey: `${id}-transfer` });

  assert.deepEqual(await scopedSummary([sourceId]), { income: 0, realExpenses: 0, investments: 0, redemptions: 0, goals: 0, refunds: 0, net: 0, savingsRate: 0 });
  assert.deepEqual(await scopedSummary([destinationId]), { income: 0, realExpenses: 0, investments: 0, redemptions: 0, goals: 0, refunds: 0, net: 0, savingsRate: 0 });
  assert.deepEqual(await scopedSummary([sourceId, destinationId]), { income: 0, realExpenses: 0, investments: 0, redemptions: 0, goals: 0, refunds: 0, net: 0, savingsRate: 0 });
  assert.deepEqual(await scopedSummary(), { income: 0, realExpenses: 0, investments: 0, redemptions: 0, goals: 0, refunds: 0, net: 0, savingsRate: 0 });

  const balances = await prisma.account.findMany({ where: { id: { in: [sourceId, destinationId] } }, select: { id: true, currentBalance: true } });
  assert.equal(balances.find((account) => account.id === sourceId)?.currentBalance.toString(), "60");
  assert.equal(balances.find((account) => account.id === destinationId)?.currentBalance.toString(), "65");
  await assert.rejects(resolveAccountScope(prisma, { userId, accountIds: [externalAccountId] }), AccountScopeError);

  await createTransferService(prisma).delete({ userId, transferGroupId: transfer.groupId });
  assert.deepEqual(await scopedSummary(), { income: 0, realExpenses: 0, investments: 0, redemptions: 0, goals: 0, refunds: 0, net: 0, savingsRate: 0 });
});

test("transferência incompleta é neutra e não pode ser tratada como uma transferência válida", async () => {
  const incomplete = await prisma.transaction.create({ data: { userId, accountId: sourceId, type: TransactionType.TRANSFER, direction: Direction.OUT, amount: 12, date: new Date("2026-07-16T12:00:00Z"), competenceMonth: "2026-07", description: "Incompleta", status: TransactionStatus.CONFIRMED, isTransfer: true, transferGroupId: `${id}-incomplete` } });

  assert.deepEqual(await scopedSummary([sourceId]), { income: 0, realExpenses: 0, investments: 0, redemptions: 0, goals: 0, refunds: 0, net: 0, savingsRate: 0 });
  await assert.rejects(createTransferService(prisma).delete({ userId, transferGroupId: incomplete.transferGroupId! }), TransferServiceError);
});
