import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { PrismaClient, CategoryKind } from "@prisma/client";
import { bootstrapDefaultCategories, defaultCategories } from "@/lib/finance/default-categories";

const prisma = new PrismaClient();
const runId = `fin001-${randomUUID()}`;

test.before(async () => {
  await prisma.appUser.create({ data: { id: runId } });
});

test.after(async () => {
  await prisma.category.deleteMany({ where: { userId: runId } });
  await prisma.appUser.delete({ where: { id: runId } });
  await prisma.$disconnect();
});

test("bootstrap creates only missing default categories on first run", async () => {
  const before = await prisma.category.count({ where: { userId: runId } });
  assert.equal(before, 0, "No categories should exist before bootstrap");

  await bootstrapDefaultCategories(runId, prisma);

  const after = await prisma.category.count({ where: { userId: runId } });
  assert.equal(after, defaultCategories.length, "Bootstrap should create exactly the default category count");
});

test("bootstrap is idempotent - re-execution does not duplicate", async () => {
  await bootstrapDefaultCategories(runId, prisma);
  const count1 = await prisma.category.count({ where: { userId: runId } });

  await bootstrapDefaultCategories(runId, prisma);
  const count2 = await prisma.category.count({ where: { userId: runId } });

  assert.equal(count1, defaultCategories.length);
  assert.equal(count2, defaultCategories.length);
});

test("bootstrap does not restore name/color on re-execution when edited", async () => {
  const existing = await prisma.category.findFirst({
    where: { userId: runId, name: "Alimentacao", kind: CategoryKind.EXPENSE },
  });
  assert.ok(existing, "Alimentacao category should exist from bootstrap");

  await prisma.category.update({
    where: { id: existing!.id },
    data: { color: "#ff0000" },
  });

  await bootstrapDefaultCategories(runId, prisma);

  const updated = await prisma.category.findUnique({ where: { id: existing!.id } });
  assert.ok(updated, "Category should still exist after re-bootstrap");
  assert.equal(updated!.color, "#ff0000", "Category color should not be overwritten by bootstrap");
});

test("bootstrap does not create Account or Transaction records", async () => {
  const accountsBefore = await prisma.account.count({ where: { userId: runId } });
  const transactionsBefore = await prisma.transaction.count({ where: { userId: runId } });

  await bootstrapDefaultCategories(runId, prisma);

  const accountsAfter = await prisma.account.count({ where: { userId: runId } });
  const transactionsAfter = await prisma.transaction.count({ where: { userId: runId } });

  assert.equal(accountsAfter, accountsBefore, "Bootstrap should not create any accounts");
  assert.equal(transactionsAfter, transactionsBefore, "Bootstrap should not create any transactions");
});

test("manual category creation still works alongside default categories", async () => {
  await bootstrapDefaultCategories(runId, prisma);

  const manual = await prisma.category.create({
    data: {
      userId: runId,
      name: "Categoria Manual",
      kind: CategoryKind.EXPENSE,
      isDefault: false,
    },
  });
  assert.ok(manual.id);

  await bootstrapDefaultCategories(runId, prisma);

  const manualAfter = await prisma.category.findUnique({ where: { id: manual.id } });
  assert.ok(manualAfter, "Manual category should still exist");
  assert.equal(manualAfter!.name, "Categoria Manual");
  assert.equal(manualAfter!.isDefault, false);

  await prisma.category.delete({ where: { id: manual.id } });
});

test("default categories are assigned isDefault: true", async () => {
  await bootstrapDefaultCategories(runId, prisma);

  const defaultCount = await prisma.category.count({ where: { userId: runId, isDefault: true } });
  assert.equal(defaultCount, defaultCategories.length, "All default categories should be marked isDefault");
});

test("default catalog contains all spec categories with correct kind", async () => {
  await bootstrapDefaultCategories(runId, prisma);

  const specIncome = ["Salario e Renda", "Rendimentos de Investimento", "Outras receitas"];
  const specExpense = [
    "Alimentacao",
    "Moradia e Contas",
    "Transporte",
    "Saude e Cuidados",
    "Compras e Pessoal",
    "Lazer e Viagens",
    "Assinaturas e Servicos",
    "Educacao",
    "Outros e Impostos",
  ];

  for (const name of specIncome) {
    const cat = await prisma.category.findFirst({ where: { userId: runId, name, kind: CategoryKind.INCOME } });
    assert.ok(cat, `Missing INCOME category: ${name}`);
    assert.equal(cat!.isDefault, true, `Category ${name} should be default`);
  }

  for (const name of specExpense) {
    const cat = await prisma.category.findFirst({ where: { userId: runId, name, kind: CategoryKind.EXPENSE } });
    assert.ok(cat, `Missing EXPENSE category: ${name}`);
    assert.equal(cat!.isDefault, true, `Category ${name} should be default`);
  }
});
