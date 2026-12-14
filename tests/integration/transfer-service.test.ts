import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { PrismaClient } from "@prisma/client";
import { createTransferInTx, createTransferService, TransferServiceError } from "@/lib/application/transfers/transfer-service";

const prisma = new PrismaClient();
const id = `spec030-${randomUUID()}`;
const userId = `${id}-user`;
let sourceId = "";
let destinationId = "";

test.before(async () => {
  await prisma.appUser.create({ data: { id: userId, accounts: { create: [{ name: "Origem", type: "CHECKING", initialBalance: 100, currentBalance: 100 }, { name: "Destino", type: "SAVINGS", initialBalance: 25, currentBalance: 25 }] } } });
  const accounts = await prisma.account.findMany({ where: { userId }, orderBy: { name: "asc" } });
  destinationId = accounts[0].id; sourceId = accounts[1].id;
});
test.after(async () => { await prisma.appUser.delete({ where: { id: userId } }); await prisma.$disconnect(); });

test("paired transfer is atomic, symmetric, replay-safe, updateable and deletable", async () => {
  const service = createTransferService(prisma);
  const input = { userId, sourceAccountId: sourceId, destinationAccountId: destinationId, amount: 30, date: new Date("2026-07-14T12:00:00Z"), description: "Reserva", idempotencyKey: `${id}-key` };
  const first = await service.create(input);
  const replay = await service.create(input);
  assert.equal(first.groupId, replay.groupId);
  assert.equal(await prisma.transaction.count({ where: { transferGroupId: first.groupId } }), 2);
  let balances = await prisma.account.findMany({ where: { id: { in: [sourceId, destinationId] } } });
  assert.equal(balances.find((account) => account.id === sourceId)?.currentBalance.toString(), "70");
  assert.equal(balances.find((account) => account.id === destinationId)?.currentBalance.toString(), "55");
  await service.update({ userId, transferGroupId: first.groupId, amount: 40, description: "Reserva atualizada" });
  balances = await prisma.account.findMany({ where: { id: { in: [sourceId, destinationId] } } });
  assert.equal(balances.find((account) => account.id === sourceId)?.currentBalance.toString(), "60");
  assert.equal(balances.find((account) => account.id === destinationId)?.currentBalance.toString(), "65");
  await service.delete({ userId, transferGroupId: first.groupId });
  assert.equal(await prisma.transaction.count({ where: { transferGroupId: first.groupId, deletedAt: null } }), 0);
  balances = await prisma.account.findMany({ where: { id: { in: [sourceId, destinationId] } } });
  assert.equal(balances.find((account) => account.id === sourceId)?.currentBalance.toString(), "100");
  assert.equal(balances.find((account) => account.id === destinationId)?.currentBalance.toString(), "25");
});

test("concurrent transfer replay commits only one pair", async () => {
  const service = createTransferService(prisma);
  const input = { userId, sourceAccountId: sourceId, destinationAccountId: destinationId, amount: 5, date: new Date("2026-07-15T12:00:00Z"), description: "Concorrente", idempotencyKey: `${id}-concurrent` };
  const [first, second] = await Promise.all([service.create(input), service.create(input)]);
  assert.equal(first.groupId, second.groupId);
  assert.equal(await prisma.transaction.count({ where: { transferGroupId: first.groupId } }), 2);
});

test("forced failure after both legs rolls transfer and balances back", async () => {
  const before = await prisma.account.findMany({ where: { id: { in: [sourceId, destinationId] } }, orderBy: { id: "asc" } });
  await assert.rejects(prisma.$transaction(async (tx) => { await createTransferInTx(tx, { userId, sourceAccountId: sourceId, destinationAccountId: destinationId, amount: 9, date: new Date("2026-07-16T12:00:00Z"), description: "Rollback" }); throw new Error("FORCED_ROLLBACK"); }), /FORCED_ROLLBACK/);
  const after = await prisma.account.findMany({ where: { id: { in: [sourceId, destinationId] } }, orderBy: { id: "asc" } });
  assert.deepEqual(after.map((account) => account.currentBalance.toString()), before.map((account) => account.currentBalance.toString()));
  assert.equal(await prisma.transaction.count({ where: { userId, description: "Rollback" } }), 0);
});

test("same-account and foreign transfers fail without ledger writes", async () => {
  const service = createTransferService(prisma);
  await assert.rejects(service.create({ userId, sourceAccountId: sourceId, destinationAccountId: sourceId, amount: 1, date: new Date(), description: "Erro" }));
  await assert.rejects(service.create({ userId: `${id}-foreign`, sourceAccountId: sourceId, destinationAccountId: destinationId, amount: 1, date: new Date(), description: "Erro" }), TransferServiceError);
  assert.equal(await prisma.transaction.count({ where: { userId, type: "TRANSFER" } }), 4);
});
