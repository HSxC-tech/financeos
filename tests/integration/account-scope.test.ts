import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { PrismaClient } from "@prisma/client";
import { AccountScopeError, resolveAccountScope } from "@/lib/finance/account-scope";

const prisma = new PrismaClient();
const runId = `scope-${randomUUID()}`;
const ownerId = `${runId}-owner`;
const foreignId = `${runId}-foreign`;

test.before(async () => { await prisma.appUser.createMany({ data: [{ id: ownerId }, { id: foreignId }] }); });
test.after(async () => { await prisma.appUser.deleteMany({ where: { id: { in: [ownerId, foreignId] } } }); await prisma.$disconnect(); });

test("account scope defaults to every active owned account and supports a requested subset", async () => {
  const [first, second, archived] = await Promise.all([
    prisma.account.create({ data: { userId: ownerId, name: "Primeira", type: "CHECKING", initialBalance: 0, currentBalance: 0 } }),
    prisma.account.create({ data: { userId: ownerId, name: "Segunda", type: "SAVINGS", initialBalance: 0, currentBalance: 0 } }),
    prisma.account.create({ data: { userId: ownerId, name: "Arquivada", type: "CASH", initialBalance: 0, currentBalance: 0, isActive: false, deletedAt: new Date() } }),
  ]);

  assert.deepEqual(new Set(await resolveAccountScope(prisma, { userId: ownerId })), new Set([first.id, second.id]));
  assert.deepEqual(await resolveAccountScope(prisma, { userId: ownerId, accountIds: [second.id, second.id] }), [second.id]);
  assert.ok(archived.id);
});

test("account scope rejects a foreign or archived requested account", async () => {
  const foreign = await prisma.account.create({ data: { userId: foreignId, name: "Estrangeira", type: "CHECKING", initialBalance: 0, currentBalance: 0 } });
  await assert.rejects(resolveAccountScope(prisma, { userId: ownerId, accountIds: [foreign.id] }), AccountScopeError);
});
