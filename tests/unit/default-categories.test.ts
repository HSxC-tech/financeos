import assert from "node:assert/strict";
import test from "node:test";
import { CategoryKind, Prisma, PrismaClient } from "@prisma/client";
import { defaultCategories, bootstrapDefaultCategories } from "@/lib/finance/default-categories";

const specIncomeCategories = ["Salario e Renda", "Rendimentos de Investimento", "Outras receitas"];
const specExpenseCategories = [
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

interface FakeCategoryDelegate {
  upsert: (args: Prisma.CategoryUpsertArgs) => Promise<Record<string, unknown>>;
}

interface FakePrismaClient {
  category: FakeCategoryDelegate;
}

test("defaultCategories contains exactly 12 entries matching streamlined set", () => {
  assert.equal(defaultCategories.length, 12);
});

test("defaultCategories contains all 3 spec income categories with INCOME kind", () => {
  const incomeCategories = defaultCategories.filter((c) => c.kind === CategoryKind.INCOME);
  assert.equal(incomeCategories.length, specIncomeCategories.length);
  for (const name of specIncomeCategories) {
    assert.ok(incomeCategories.find((c) => c.name === name), `Missing income category: ${name}`);
  }
});

test("defaultCategories contains all 9 spec expense categories with EXPENSE kind", () => {
  const expenseCategories = defaultCategories.filter((c) => c.kind === CategoryKind.EXPENSE);
  assert.equal(expenseCategories.length, specExpenseCategories.length);
  for (const name of specExpenseCategories) {
    assert.ok(expenseCategories.find((c) => c.name === name), `Missing expense category: ${name}`);
  }
});

test("there are no duplicate category names across kinds", () => {
  const names = defaultCategories.map((c) => c.name);
  const uniqueNames = new Set(names);
  assert.equal(names.length, uniqueNames.size, "All category names should be unique");
});

test("all default categories have valid kind values", () => {
  const validKinds = Object.values(CategoryKind);
  for (const cat of defaultCategories) {
    assert.ok(validKinds.includes(cat.kind), `Invalid kind for category ${cat.name}`);
  }
});

test("bootstrapDefaultCategories performs upsert for each default category", async () => {
  const upserted: { name: string; kind: CategoryKind }[] = [];

  const fakeClient: FakePrismaClient = {
    category: {
      upsert: async (args: Prisma.CategoryUpsertArgs) => {
        const create = args.create as { name: string; kind: CategoryKind };
        upserted.push({ name: create.name, kind: create.kind });
        return {
          id: `cat-${upserted.length}`,
          userId: "user-1",
          name: create.name,
          kind: create.kind,
          color: null,
          icon: null,
          isDefault: true,
          deletedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      },
    },
  };

  await bootstrapDefaultCategories("user-1", fakeClient as unknown as Pick<PrismaClient, "category">);
  assert.equal(upserted.length, defaultCategories.length);
});

test("bootstrapDefaultCategories is idempotent - re-execution does not duplicate", async () => {
  const store = new Map<string, { id: string; userId: string; name: string; kind: CategoryKind; isDefault: boolean }>();

  const fakeClient: FakePrismaClient = {
    category: {
      upsert: async (args: Prisma.CategoryUpsertArgs) => {
        const create = args.create as { userId: string; name: string; kind: CategoryKind };
        const key = `${create.userId}:${create.name}:${create.kind}`;
        if (!store.has(key)) {
          store.set(key, {
            id: `cat-${store.size + 1}`,
            userId: create.userId,
            name: create.name,
            kind: create.kind,
            isDefault: true,
          });
        }
        return store.get(key) as Record<string, unknown>;
      },
    },
  };

  await bootstrapDefaultCategories("user-1", fakeClient as unknown as Pick<PrismaClient, "category">);
  assert.equal(store.size, defaultCategories.length);

  await bootstrapDefaultCategories("user-1", fakeClient as unknown as Pick<PrismaClient, "category">);
  assert.equal(store.size, defaultCategories.length);
});
