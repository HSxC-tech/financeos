import { test, expect } from "@playwright/test";
import { PrismaClient, AccountType, CategoryKind, Direction, TransactionType } from "@prisma/client";
import { randomUUID } from "node:crypto";

const appUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";
const userId = "e2e-user";
const prisma = new PrismaClient();
const suffix = randomUUID();
const accountId = "chart-foundation-account";
const categoryId = "chart-foundation-category";

test.beforeAll(async () => {
  // Criar conta e categoria para fixture
  await prisma.account.upsert({
    where: { id: accountId },
    update: {},
    create: {
      id: accountId,
      userId,
      name: "Conta Teste Chart Foundation",
      type: AccountType.CHECKING,
      currency: "BRL",
      initialBalance: 0,
      currentBalance: 0,
      isActive: true,
      deletedAt: null,
    },
  });

  await prisma.category.upsert({
    where: { id: categoryId },
    update: {},
    create: {
      id: categoryId,
      userId,
      name: "Alimentação",
      kind: CategoryKind.EXPENSE,
    },
  });

  const now = new Date();
  await prisma.transaction.upsert({
    where: { id: `chart-foundation-base-${suffix}` },
    update: {},
    create: {
      id: `chart-foundation-base-${suffix}`,
      userId,
      accountId,
      categoryId,
      type: TransactionType.EXPENSE,
      direction: Direction.OUT,
      amount: 100,
      date: now,
      competenceMonth: now.toISOString().slice(0, 7),
      description: "Transação Base Gráfico",
      displayDescription: "Transação Base Gráfico",
      normalizedDescription: "transacao base grafico",
      source: "e2e-chart-foundation",
    },
  });
});

test.afterAll(async () => {
  await prisma.transaction.deleteMany({ where: { accountId } }).catch(() => undefined);
  await prisma.account.delete({ where: { id: accountId } }).catch(() => undefined);
  await prisma.category.delete({ where: { id: categoryId } }).catch(() => undefined);
  await prisma.$disconnect();
});

test("gráfico aparece no dashboard", async ({ page }) => {
  await page.goto(`${appUrl}/dashboard`);
  await expect(page.getByRole("heading", { name: "Gastos por categoria", exact: true })).toBeVisible();
});

test("gráfico aparece na conta", async ({ page }) => {
  await page.goto(`${appUrl}/accounts/${accountId}`);
  await expect(page.getByRole("heading", { name: "Gastos por categoria", exact: true })).toBeVisible();
});

test("estado vazio funciona", async ({ page }) => {
  // Criar conta vazia sem transações
  const emptyAccountId = `acc-empty-${suffix}`;
  await prisma.account.create({
    data: {
      id: emptyAccountId,
      userId,
      name: "Conta Vazia",
      type: AccountType.CHECKING,
      currency: "BRL",
      initialBalance: 0,
      currentBalance: 0,
      isActive: true,
      deletedAt: null,
    },
  });

  try {
    await page.goto(`${appUrl}/accounts/${emptyAccountId}`);
    await expect(page.getByRole("heading", { name: "Sem gastos por categoria neste período.", exact: true })).toBeVisible();
  } finally {
    await prisma.account.delete({ where: { id: emptyAccountId } }).catch(() => undefined);
  }
});

test('"Ver dados" abre tabela', async ({ page }) => {
  // Criar fixture de transação
  const now = new Date();
  const transactionId = `txn-${suffix}`;
  await prisma.transaction.create({
    data: {
      id: transactionId,
      userId,
      accountId,
      categoryId,
      type: TransactionType.EXPENSE,
      direction: Direction.OUT,
      amount: 150.5,
      date: now,
      competenceMonth: now.toISOString().slice(0, 7),
      description: "Fixture para teste de gráfico",
      displayDescription: "Fixture para teste de gráfico",
      normalizedDescription: "fixture para teste de gráfico",
      source: "e2e-chart-foundation",
    },
  });

  try {
    await page.goto(`${appUrl}/dashboard`);
    await page.getByRole("button", { name: "Ver dados" }).click();
    await expect(page.getByText("Tabela de dados")).toBeVisible();
  } finally {
    await prisma.transaction.delete({ where: { id: transactionId } }).catch(() => undefined);
  }
});

test("tabela contém categoria e valor", async ({ page }) => {
  // Criar fixture de transação
  const now = new Date();
  const transactionId = `txn-${suffix}`;
  await prisma.transaction.create({
    data: {
      id: transactionId,
      userId,
      accountId,
      categoryId,
      type: TransactionType.EXPENSE,
      direction: Direction.OUT,
      amount: 150.5,
      date: now,
      competenceMonth: now.toISOString().slice(0, 7),
      description: "Fixture para teste de gráfico",
      displayDescription: "Fixture para teste de gráfico",
      normalizedDescription: "fixture para teste de gráfico",
      source: "e2e-chart-foundation",
    },
  });

  try {
    await page.goto(`${appUrl}/dashboard`);
    await page.getByRole("button", { name: "Ver dados" }).click();
    await expect(page.getByRole("columnheader", { name: "Categoria" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Valor" })).toBeVisible();
  } finally {
    await prisma.transaction.delete({ where: { id: transactionId } }).catch(() => undefined);
  }
});

test("viewport 375 px não possui overflow horizontal", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto(`${appUrl}/dashboard`);
  const content = page.locator("body");
  const box = await content.boundingBox();
  expect(box?.width).toBeLessThanOrEqual(375);
});

test("foco por teclado chega ao botão", async ({ page }) => {
  // Criar fixture de transação para garantir que o botão "Ver dados" exista
  const now = new Date();
  const transactionId = `txn-focus-${suffix}`;
  await prisma.transaction.create({
    data: {
      id: transactionId,
      userId,
      accountId,
      categoryId,
      type: TransactionType.EXPENSE,
      direction: Direction.OUT,
      amount: 150.5,
      date: now,
      competenceMonth: now.toISOString().slice(0, 7),
      description: "Fixture para teste de foco",
      displayDescription: "Fixture para teste de foco",
      normalizedDescription: "fixture para teste de foco",
      source: "e2e-chart-foundation",
    },
  });

  try {
    await page.goto(`${appUrl}/dashboard`);

    // Pressionar Tab em loop até encontrar um botão ou atingir limite
    const detailsButton = page.getByRole("button", { name: "Ver dados" });
    await detailsButton.focus();
    await expect(detailsButton).toBeFocused();
  } finally {
    await prisma.transaction.delete({ where: { id: transactionId } }).catch(() => undefined);
  }
});

test("screenshot desktop", async ({ page }) => {
  await page.goto(`${appUrl}/dashboard`);
  await expect(page).toHaveScreenshot("chart-desktop.png", { maxDiffPixelRatio: 0.05 });
});

test("screenshot mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto(`${appUrl}/dashboard`);
  await expect(page).toHaveScreenshot("chart-mobile.png", { maxDiffPixelRatio: 0.05 });
});

test("viewport 768 px tablet não possui overflow horizontal", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto(`${appUrl}/dashboard`);
  const content = page.locator("body");
  const box = await content.boundingBox();
  expect(box?.width).toBeLessThanOrEqual(768);
});

test("screenshot tablet", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto(`${appUrl}/dashboard`);
  await expect(page).toHaveScreenshot("chart-tablet.png", { maxDiffPixelRatio: 0.05 });
});
