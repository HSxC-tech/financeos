import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { PrismaClient } from "@prisma/client";
import { buildTransactionListWhere, resolveTransactionListFilters, resolveTransactionPagination } from "@/lib/finance/transaction-list-filters";

const prisma = new PrismaClient();
const runId = `transaction-list-${randomUUID()}`;
const userId = `${runId}-user`;

test.before(async () => {
  await prisma.appUser.create({ data: { id: userId } });
  const account = await prisma.account.create({ data: { userId, name: "Conta de teste", type: "CHECKING", initialBalance: 0, currentBalance: 0 } });
  await prisma.transaction.createMany({
    data: [
      { userId, accountId: account.id, type: "EXPENSE", direction: "OUT", amount: 10, date: new Date("2026-06-10T12:00:00.000Z"), competenceMonth: "2026-06", description: "Mercado junho", normalizedDescription: "MERCADO JUNHO" },
      { userId, accountId: account.id, type: "EXPENSE", direction: "OUT", amount: 20, date: new Date("2026-06-20T12:00:00.000Z"), competenceMonth: "2026-06", description: "Mercado extra", normalizedDescription: "MERCADO EXTRA" },
      { userId, accountId: account.id, type: "EXPENSE", direction: "OUT", amount: 30, date: new Date("2026-07-01T12:00:00.000Z"), competenceMonth: "2026-07", description: "Mercado julho", normalizedDescription: "MERCADO JULHO" },
    ],
  });
});

test.after(async () => {
  await prisma.appUser.delete({ where: { id: userId } });
  await prisma.$disconnect();
});

test("database pagination and export filters share the same bounded transaction query", async () => {
  const filters = resolveTransactionListFilters({ period: "custom", from: "2026-06-01", to: "2026-06-30", q: "mercado", page: "1", pageSize: "20" });
  const account = await prisma.account.findFirstOrThrow({ where: { userId } });
  const where = buildTransactionListWhere(userId, [account.id], filters);
  assert.equal(await prisma.transaction.count({ where: { userId } }), 3);
  const total = await prisma.transaction.count({ where });
  const pagination = resolveTransactionPagination(total, filters);
  const transactions = await prisma.transaction.findMany({ where, orderBy: { date: "desc" }, skip: (pagination.page - 1) * pagination.pageSize, take: pagination.pageSize });

  assert.equal(total, 2);
  assert.equal(transactions.length, 2);
  assert.deepEqual(transactions.map((transaction) => transaction.competenceMonth), ["2026-06", "2026-06"]);
  assert.equal(pagination.totalPages, 1);
});
