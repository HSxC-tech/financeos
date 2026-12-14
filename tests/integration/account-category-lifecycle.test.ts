import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { Direction, PrismaClient, TransactionType } from "@prisma/client";
import { AccountLifecycleError, createAccountService } from "@/lib/application/accounts/account-service";
import { CategoryLifecycleError, createCategoryService } from "@/lib/application/categories/category-service";

const prisma = new PrismaClient();
const runId = `spec028-${randomUUID()}`;
const users = [`${runId}-owner`, `${runId}-foreign`];
const accountService = createAccountService(prisma);
const categoryService = createCategoryService(prisma);

test.before(async () => {
  await prisma.appUser.createMany({ data: users.map((id) => ({ id })) });
});

test.after(async () => {
  await prisma.appUser.deleteMany({ where: { id: { in: users } } });
  await prisma.$disconnect();
});

test("account lifecycle preserves initial balance and excludes archived account from active list", async () => {
  const account = await accountService.create({ userId: users[0], name: "Principal", type: "CHECKING", currency: "BRL", initialBalance: 125.5 });
  await accountService.rename({ userId: users[0], accountId: account.id, name: "Principal renomeada" });
  const archived = await accountService.archive({ userId: users[0], accountId: account.id });

  assert.equal(archived.initialBalance.toString(), "125.5");
  assert.equal(archived.currentBalance.toString(), "125.5");
  assert.equal(archived.isActive, false);
  assert.ok(archived.deletedAt);
  assert.equal((await accountService.list(users[0], true)).some((item) => item.id === account.id), false);
});

test("category archive keeps historical transaction labels while active selectors exclude it", async () => {
  const account = await accountService.create({ userId: users[0], name: "Historico", type: "CHECKING", currency: "BRL", initialBalance: 0 });
  const category = await categoryService.create({ userId: users[0], name: "Mercado", kind: "EXPENSE", color: "#123456", icon: "cart" });
  const transaction = await prisma.transaction.create({
    data: {
      userId: users[0], accountId: account.id, categoryId: category.id,
      type: TransactionType.EXPENSE, direction: Direction.OUT, amount: 20,
      date: new Date("2026-07-11T12:00:00Z"), competenceMonth: "2026-07",
      description: "SPEC-028 history", source: "integration-test",
    },
  });

  await categoryService.archive({ userId: users[0], categoryId: category.id });
  assert.equal((await categoryService.list(users[0], true)).some((item) => item.id === category.id), false);
  const historical = await prisma.transaction.findUniqueOrThrow({ where: { id: transaction.id }, include: { account: true, category: true } });
  assert.equal(historical.account.name, "Historico");
  assert.equal(historical.category?.name, "Mercado");
});

test("foreign account and category mutations return the same generic safe error", async () => {
  const account = await accountService.create({ userId: users[1], name: "Foreign", type: "CASH", currency: "BRL", initialBalance: 0 });
  const category = await categoryService.create({ userId: users[1], name: "Foreign", kind: "OTHER" });

  await assert.rejects(accountService.rename({ userId: users[0], accountId: account.id, name: "Leak" }), (error: unknown) => error instanceof AccountLifecycleError && error.message === "Recurso nao encontrado.");
  await assert.rejects(categoryService.rename({ userId: users[0], categoryId: category.id, name: "Leak" }), (error: unknown) => error instanceof CategoryLifecycleError && error.message === "Recurso nao encontrado.");
});
