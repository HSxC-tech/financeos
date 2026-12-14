import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { PrismaClient, AccountType, AccountVisibility, TransactionType, Direction, TransactionStatus } from "@prisma/client";
import { exportUserData } from "@/lib/application/exports/finance-export";
import { applyRestore, previewRestore } from "@/lib/application/exports/finance-import";
import { bootstrapDefaultCategories } from "@/lib/finance/default-categories";

const TEST_DB_URL = process.env.TEST_DATABASE_URL || "postgresql://postgres:postgres@127.0.0.1:55432/financeos_test";
const prisma = new PrismaClient({ datasources: { db: { url: TEST_DB_URL } } });

describe("HARD-007: Clean Install, Seed, Export, Drop and Recovery Verification", () => {
  const userId = "clean-install-user-1";
  let accountId = "";
  let categoryId = "";
  let merchantId = "";
  let txn1Id = "";
  let txn2Id = "";

  before(async () => {
    await prisma.appUser.upsert({
      where: { id: userId },
      create: { id: userId, email: "clean-install-user-1@test.com", name: "Clean User" },
      update: {},
    });
  });

  after(async () => {
    await prisma.transaction.deleteMany({ where: { userId } }).catch(() => undefined);
    await prisma.merchant.deleteMany({ where: { ownerUserId: userId } }).catch(() => undefined);
    await prisma.category.deleteMany({ where: { userId } }).catch(() => undefined);
    await prisma.account.deleteMany({ where: { userId } }).catch(() => undefined);
    await prisma.appUser.delete({ where: { id: userId } }).catch(() => undefined);
    await prisma.$disconnect();
  });

  it("1. seeds default categories and creates fresh user accounts and transactions", async () => {
    // 1. Seed default categories
    await bootstrapDefaultCategories(userId, prisma);
    const seededCategories = await prisma.category.findMany({ where: { userId } });
    assert.ok(seededCategories.length >= 9, "Deve semear as 9 categorias padrão");

    // 2. Create checking account
    const account = await prisma.account.create({
      data: {
        userId,
        name: "Conta Corrente Clean Install",
        type: AccountType.CHECKING,
        visibility: AccountVisibility.PRIVATE,
        currency: "BRL",
        initialBalance: 1000.0,
        currentBalance: 1450.5,
      },
    });
    accountId = account.id;

    // 3. Create custom category
    const category = await prisma.category.create({
      data: {
        userId,
        name: "Investimentos Clean Install",
        kind: "INCOME",
        color: "#2563EB",
      },
    });
    categoryId = category.id;

    // 4. Create merchant
    const merchant = await prisma.merchant.create({
      data: {
        scopeKey: `u:${userId}`,
        ownerUserId: userId,
        name: "Supermercado Clean",
      },
    });
    merchantId = merchant.id;

    // 5. Create transactions
    const txn1 = await prisma.transaction.create({
      data: {
        userId,
        accountId,
        categoryId,
        amount: 500.5,
        date: new Date("2026-09-01T10:00:00.000Z"),
        description: "Rendimento Dividendos",
        normalizedDescription: "rendimento dividendos",
        type: TransactionType.INCOME,
        direction: Direction.IN,
        status: TransactionStatus.CONFIRMED,
        competenceMonth: "2026-09",
      },
    });
    txn1Id = txn1.id;

    const txn2 = await prisma.transaction.create({
      data: {
        userId,
        accountId,
        categoryId: seededCategories[0].id,
        amount: 50.0,
        date: new Date("2026-09-01T14:30:00.000Z"),
        description: "Compras Mercado",
        normalizedDescription: "compras mercado",
        type: TransactionType.EXPENSE,
        direction: Direction.OUT,
        status: TransactionStatus.CONFIRMED,
        competenceMonth: "2026-09",
      },
    });
    txn2Id = txn2.id;

    assert.ok(accountId && categoryId && merchantId && txn1Id && txn2Id);
  });

  it("2. exports clean user backup JSON without leaking secrets", async () => {
    const backup = await exportUserData(prisma, userId);

    assert.equal(backup.version, 1);
    assert.equal(backup.ownerUserId, userId);
    assert.ok(backup.accounts.length >= 1);
    assert.ok(backup.categories.length >= 10);
    assert.ok(backup.merchants.length >= 1);
    assert.ok(backup.transactions.length >= 2);

    // Verify secrets are not leaked
    const jsonStr = JSON.stringify(backup);
    assert.equal(/secret|token|password|api[_-]?key/i.test(jsonStr), false, "Não deve conter chaves sensíveis");

    // Preview restore
    const preview = previewRestore(backup);
    assert.equal(preview.checksumValid, true);
    assert.equal(preview.canApply, true);
    assert.equal(preview.counts.accounts, backup.accounts.length);
    assert.equal(preview.counts.transactions, backup.transactions.length);
  });

  it("3. restores backup into clean database state and verifies financial invariants", async () => {
    // Export data first
    const backup = await exportUserData(prisma, userId);

    // Clean user records to simulate fresh recovery
    await prisma.transaction.deleteMany({ where: { userId } });
    await prisma.merchant.deleteMany({ where: { ownerUserId: userId } });
    await prisma.category.deleteMany({ where: { userId } });
    await prisma.account.deleteMany({ where: { userId } });

    // Assert records are zeroed
    const countBefore = await prisma.transaction.count({ where: { userId } });
    assert.equal(countBefore, 0, "Transações devem estar zeradas antes do restore");

    // Apply restore
    const restoreResult = await applyRestore(prisma, userId, backup);
    assert.equal(restoreResult.success, true);

    // Verify financial invariants
    const restoredAccounts = await prisma.account.findMany({ where: { userId } });
    assert.equal(restoredAccounts.length, backup.accounts.length);
    assert.equal(restoredAccounts[0].name, "Conta Corrente Clean Install");
    assert.equal(Number(restoredAccounts[0].initialBalance), 1000.0);
    assert.equal(Number(restoredAccounts[0].currentBalance), 1450.5);

    const restoredTransactions = await prisma.transaction.findMany({ where: { userId }, orderBy: { date: "asc" } });
    assert.equal(restoredTransactions.length, 2);
    assert.equal(restoredTransactions[0].description, "Rendimento Dividendos");
    assert.equal(Number(restoredTransactions[0].amount), 500.5);
    assert.equal(restoredTransactions[1].description, "Compras Mercado");
    assert.equal(Number(restoredTransactions[1].amount), 50.0);

    const restoredMerchants = await prisma.merchant.findMany({ where: { ownerUserId: userId } });
    assert.equal(restoredMerchants.length, 1);
    assert.equal(restoredMerchants[0].name, "Supermercado Clean");

    // Clean up test user records
    await prisma.transaction.deleteMany({ where: { userId } });
    await prisma.merchant.deleteMany({ where: { ownerUserId: userId } });
    await prisma.category.deleteMany({ where: { userId } });
    await prisma.account.deleteMany({ where: { userId } });
  });
});
