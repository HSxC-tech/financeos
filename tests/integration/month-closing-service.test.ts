import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { Direction, PrismaClient, TransactionType } from "@prisma/client";
import { createMonthClosingService } from "@/lib/application/reports/month-closing-service";

const prisma = new PrismaClient(); const id = `spec032-${randomUUID()}`; const userId = `${id}-user`; let accountId = ""; let secondAccountId = "";
test.before(async () => { const user = await prisma.appUser.create({ data: { id: userId, accounts: { create: [{ name: "Fechamento", type: "CHECKING", initialBalance: 0, currentBalance: 0 }, { name: "Reserva", type: "SAVINGS", initialBalance: 0, currentBalance: 0 }] } }, include: { accounts: true } }); accountId = user.accounts.find((account) => account.name === "Fechamento")!.id; secondAccountId = user.accounts.find((account) => account.name === "Reserva")!.id; });
test.after(async () => { await prisma.appUser.delete({ where: { id: userId } }); await prisma.$disconnect(); });
test("monthly close is idempotent, becomes stale on source change, and reclose versions history", async () => {
  const service = createMonthClosingService(prisma); const month = "2026-07";
  const empty = await service.close({ userId, month }); assert.equal(empty.status, "CLOSED");
  const replay = await service.close({ userId, month }); assert.equal(replay.status, "UNCHANGED"); assert.equal(replay.close.version, 1);
  await prisma.transaction.create({ data: { userId, accountId, type: TransactionType.INCOME, direction: Direction.IN, amount: 50, date: new Date("2026-07-10T12:00:00Z"), competenceMonth: month, description: "Novo fato" } });
  const stale = await service.close({ userId, month }); assert.equal(stale.status, "STALE");
  const reclose = await service.close({ userId, month, confirmReclose: true }); assert.equal(reclose.status, "CLOSED"); assert.equal(reclose.close.version, 2);
  assert.equal(await prisma.monthlyCloseVersion.count({ where: { userId, month } }), 2);
});

test("monthly closing versions are isolated by the selected account scope", async () => {
  const service = createMonthClosingService(prisma); const month = "2026-08";
  const oneAccount = await service.close({ userId, month, accountIds: [accountId] });
  const allAccounts = await service.close({ userId, month, accountIds: [accountId, secondAccountId] });
  assert.equal(oneAccount.status, "CLOSED");
  assert.equal(allAccounts.status, "CLOSED");
  assert.notEqual(oneAccount.close.id, allAccounts.close.id);
  assert.equal((await service.latest(userId, month, [accountId]))?.id, oneAccount.close.id);
  assert.equal((await service.latest(userId, month, [accountId, secondAccountId]))?.id, allAccounts.close.id);
});
