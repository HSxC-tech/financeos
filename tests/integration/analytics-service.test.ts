import assert from "node:assert/strict";
import test from "node:test";
import { TransactionType, Direction, TransactionStatus, AccountType, CategoryKind } from "@prisma/client";
import { AnalyticsService } from "../../lib/analytics/service";
import { AnalyticsQuery } from "../../lib/analytics/types";
import { prisma } from "../../lib/db/prisma";

test("AnalyticsService Integration deve calcular totais corretamente com saldo de abertura", async () => {
  const service = new AnalyticsService(prisma);
  const userId = "test-user-integration-1";
  const accountId = "test-account-integration-1";
  const categoryId = "test-category-integration-1";

  try {
    // Criar dados de teste
    await prisma.appUser.create({
      data: { id: userId, email: "test@example.com", name: "Test User" },
    });

    await prisma.account.create({
      data: {
        id: accountId,
        userId,
        name: "Test Account",
        type: AccountType.CHECKING,
        currency: "BRL",
        initialBalance: 0,
        currentBalance: 0,
      },
    });

    await prisma.category.create({
      data: {
        id: categoryId,
        userId,
        name: "Test Category",
        kind: CategoryKind.EXPENSE,
      },
    });

    // Criar transação anterior para saldo de abertura
    await prisma.transaction.create({
      data: {
        id: "tx-opening",
        userId,
        accountId,
        amount: 1000,
        currency: "BRL",
        date: new Date("2024-01-01"),
        type: TransactionType.INCOME,
        direction: Direction.IN,
        status: TransactionStatus.CONFIRMED,
        description: "Opening balance",
        competenceMonth: "2024-01",
        source: "manual",
      },
    });

    // Criar transações no período
    await prisma.transaction.create({
      data: {
        id: "tx-income",
        userId,
        accountId,
        amount: 2000,
        currency: "BRL",
        date: new Date("2024-02-01"),
        type: TransactionType.INCOME,
        direction: Direction.IN,
        status: TransactionStatus.CONFIRMED,
        description: "Income",
        competenceMonth: "2024-02",
        source: "manual",
      },
    });

    await prisma.transaction.create({
      data: {
        id: "tx-expense",
        userId,
        accountId,
        amount: 500,
        currency: "BRL",
        date: new Date("2024-02-15"),
        type: TransactionType.EXPENSE,
        direction: Direction.OUT,
        status: TransactionStatus.CONFIRMED,
        description: "Expense",
        competenceMonth: "2024-02",
        source: "manual",
      },
    });

    const query: AnalyticsQuery = {
      userId,
      startDate: "2024-02-01",
      endDate: "2024-02-28",
      granularity: "monthly",
    };

    const result = await service.analyze(query);

    assert.equal(result.totals.openingBalance, 1000);
    assert.equal(result.totals.income, 2000);
    assert.equal(result.totals.expenses, 500);
    assert.equal(result.totals.closingBalance, 2500);
  } finally {
    // Limpar dados de teste
    await prisma.transaction.deleteMany({
      where: { userId },
    });
    await prisma.category.deleteMany({
      where: { userId },
    });
    await prisma.account.deleteMany({
      where: { id: accountId },
    });
    await prisma.appUser.deleteMany({
      where: { id: userId },
    });
  }
});

test("AnalyticsService Integration deve excluir transferências dos totais", async () => {
  const service = new AnalyticsService(prisma);
  const userId = "test-user-integration-2";
  const accountId = "test-account-integration-2";
  const categoryId = "test-category-integration-2";

  try {
    // Criar dados de teste
    await prisma.appUser.create({
      data: { id: userId, email: "test2@example.com", name: "Test User 2" },
    });

    await prisma.account.create({
      data: {
        id: accountId,
        userId,
        name: "Test Account 2",
        type: AccountType.CHECKING,
        currency: "BRL",
        initialBalance: 0,
        currentBalance: 0,
      },
    });

    await prisma.category.create({
      data: {
        id: categoryId,
        userId,
        name: "Test Category 2",
        kind: CategoryKind.EXPENSE,
      },
    });

    await prisma.transaction.create({
      data: {
        id: "tx-income",
        userId,
        accountId,
        amount: 1000,
        currency: "BRL",
        date: new Date("2024-02-01"),
        type: TransactionType.INCOME,
        direction: Direction.IN,
        status: TransactionStatus.CONFIRMED,
        description: "Income",
        competenceMonth: "2024-02",
        source: "manual",
      },
    });

    await prisma.transaction.create({
      data: {
        id: "tx-transfer",
        userId,
        accountId,
        amount: 300,
        currency: "BRL",
        date: new Date("2024-02-10"),
        type: TransactionType.TRANSFER,
        direction: Direction.OUT,
        status: TransactionStatus.CONFIRMED,
        isTransfer: true,
        description: "Transfer",
        competenceMonth: "2024-02",
        source: "manual",
      },
    });

    const query: AnalyticsQuery = {
      userId,
      startDate: "2024-02-01",
      endDate: "2024-02-28",
      granularity: "monthly",
    };

    const result = await service.analyze(query);

    assert.equal(result.totals.income, 1000);
    assert.equal(result.totals.expenses, 0);
  } finally {
    // Limpar dados de teste
    await prisma.transaction.deleteMany({
      where: { userId },
    });
    await prisma.category.deleteMany({
      where: { userId },
    });
    await prisma.account.deleteMany({
      where: { id: accountId },
    });
    await prisma.appUser.deleteMany({
      where: { id: userId },
    });
  }
});

test("AnalyticsService Integration deve respeitar ownership por userId", async () => {
  const service = new AnalyticsService(prisma);
  const userId = "test-user-integration-3";
  const otherUserId = "other-user-integration-3";
  const accountId = "test-account-integration-3";
  const otherAccountId = "other-account-integration-3";
  const categoryId = "test-category-integration-3";

  try {
    // Criar dados de teste
    await prisma.appUser.create({
      data: { id: userId, email: "test3@example.com", name: "Test User 3" },
    });

    await prisma.appUser.create({
      data: { id: otherUserId, email: "other3@example.com", name: "Other User 3" },
    });

    await prisma.account.create({
      data: {
        id: accountId,
        userId,
        name: "Test Account 3",
        type: AccountType.CHECKING,
        currency: "BRL",
        initialBalance: 0,
        currentBalance: 0,
      },
    });

    await prisma.account.create({
      data: {
        id: otherAccountId,
        userId: otherUserId,
        name: "Other Account 3",
        type: AccountType.CHECKING,
        currency: "BRL",
        initialBalance: 0,
        currentBalance: 0,
      },
    });

    await prisma.category.create({
      data: {
        id: categoryId,
        userId,
        name: "Test Category 3",
        kind: CategoryKind.EXPENSE,
      },
    });

    await prisma.transaction.create({
      data: {
        id: "tx-other-user",
        userId: otherUserId,
        accountId: otherAccountId,
        amount: 5000,
        currency: "BRL",
        date: new Date("2024-02-01"),
        type: TransactionType.INCOME,
        direction: Direction.IN,
        status: TransactionStatus.CONFIRMED,
        description: "Other User Income",
        competenceMonth: "2024-02",
        source: "manual",
      },
    });

    const query: AnalyticsQuery = {
      userId,
      startDate: "2024-02-01",
      endDate: "2024-02-28",
      granularity: "monthly",
    };

    const result = await service.analyze(query);

    assert.equal(result.totals.income, 0);
  } finally {
    // Limpar dados de teste
    await prisma.transaction.deleteMany({
      where: { userId: { in: [userId, otherUserId] } },
    });
    await prisma.category.deleteMany({
      where: { userId: { in: [userId, otherUserId] } },
    });
    await prisma.account.deleteMany({
      where: { id: { in: [accountId, otherAccountId] } },
    });
    await prisma.appUser.deleteMany({
      where: { id: { in: [userId, otherUserId] } },
    });
  }
});

test("AnalyticsService Integration deve calcular saldo de abertura histórico corretamente", async () => {
  const service = new AnalyticsService(prisma);
  const userId = "test-user-integration-4";
  const accountId = "test-account-integration-4";
  const categoryId = "test-category-integration-4";

  try {
    // Criar dados de teste
    await prisma.appUser.create({
      data: { id: userId, email: "test4@example.com", name: "Test User 4" },
    });

    await prisma.account.create({
      data: {
        id: accountId,
        userId,
        name: "Test Account 4",
        type: AccountType.CHECKING,
        currency: "BRL",
        initialBalance: 0,
        currentBalance: 0,
      },
    });

    await prisma.category.create({
      data: {
        id: categoryId,
        userId,
        name: "Test Category 4",
        kind: CategoryKind.EXPENSE,
      },
    });

    // Criar transações em diferentes datas
    await prisma.transaction.create({
      data: {
        id: "tx-2023",
        userId,
        accountId,
        amount: 500,
        currency: "BRL",
        date: new Date("2023-12-01"),
        type: TransactionType.INCOME,
        direction: Direction.IN,
        status: TransactionStatus.CONFIRMED,
        description: "2023 Income",
        competenceMonth: "2023-12",
        source: "manual",
      },
    });

    await prisma.transaction.create({
      data: {
        id: "tx-early-2024",
        userId,
        accountId,
        amount: 300,
        currency: "BRL",
        date: new Date("2024-01-15"),
        type: TransactionType.INCOME,
        direction: Direction.IN,
        status: TransactionStatus.CONFIRMED,
        description: "Early 2024 Income",
        competenceMonth: "2024-01",
        source: "manual",
      },
    });

    const query: AnalyticsQuery = {
      userId,
      startDate: "2024-02-01",
      endDate: "2024-02-28",
      granularity: "monthly",
    };

    const result = await service.analyze(query);

    assert.equal(result.totals.openingBalance, 800);
  } finally {
    // Limpar dados de teste
    await prisma.transaction.deleteMany({
      where: { userId },
    });
    await prisma.category.deleteMany({
      where: { userId },
    });
    await prisma.account.deleteMany({
      where: { id: accountId },
    });
    await prisma.appUser.deleteMany({
      where: { id: userId },
    });
  }
});

test("AnalyticsService Integration getCategoryBreakdown agrupa categorias no banco PostgreSQL com ordenação correta", async () => {
  const service = new AnalyticsService(prisma);
  const userId = "test-user-integration-cat-breakdown";
  const accountId = "test-account-integration-cat-breakdown";
  const catAlimentacaoId = "test-cat-alimentacao";
  const catMoradiaId = "test-cat-moradia";

  try {
    await prisma.appUser.create({
      data: { id: userId, email: "catbreakdown@example.com", name: "Cat User" },
    });

    await prisma.account.create({
      data: {
        id: accountId,
        userId,
        name: "Cat Account",
        type: AccountType.CHECKING,
        currency: "BRL",
        initialBalance: 0,
        currentBalance: 0,
      },
    });

    await prisma.category.create({
      data: {
        id: catAlimentacaoId,
        userId,
        name: "Alimentação",
        kind: CategoryKind.EXPENSE,
      },
    });

    await prisma.category.create({
      data: {
        id: catMoradiaId,
        userId,
        name: "Moradia",
        kind: CategoryKind.EXPENSE,
      },
    });

    await prisma.transaction.createMany({
      data: [
        {
          id: "tx-cat-alim",
          userId,
          accountId,
          categoryId: catAlimentacaoId,
          amount: 50,
          currency: "BRL",
          date: new Date("2026-07-10"),
          type: TransactionType.EXPENSE,
          direction: Direction.OUT,
          status: TransactionStatus.CONFIRMED,
          isTransfer: false,
          description: "Almoço",
          competenceMonth: "2026-07",
          source: "manual",
        },
        {
          id: "tx-cat-moradia",
          userId,
          accountId,
          categoryId: catMoradiaId,
          amount: 80,
          currency: "BRL",
          date: new Date("2026-07-12"),
          type: TransactionType.EXPENSE,
          direction: Direction.OUT,
          status: TransactionStatus.CONFIRMED,
          isTransfer: false,
          description: "Aluguel parcial",
          competenceMonth: "2026-07",
          source: "manual",
        },
        {
          id: "tx-cat-sem-cat",
          userId,
          accountId,
          categoryId: null,
          amount: 20,
          currency: "BRL",
          date: new Date("2026-07-15"),
          type: TransactionType.EXPENSE,
          direction: Direction.OUT,
          status: TransactionStatus.CONFIRMED,
          isTransfer: false,
          description: "Gasto avulso",
          competenceMonth: "2026-07",
          source: "manual",
        },
        {
          id: "tx-cat-transfer",
          userId,
          accountId,
          categoryId: catAlimentacaoId,
          amount: 500,
          currency: "BRL",
          date: new Date("2026-07-20"),
          type: TransactionType.TRANSFER,
          direction: Direction.OUT,
          status: TransactionStatus.CONFIRMED,
          isTransfer: true,
          description: "Transferência interna",
          competenceMonth: "2026-07",
          source: "manual",
        },
      ],
    });

    const result = await service.getCategoryBreakdown({
      userId,
      startDate: "2026-07-01",
      endDate: "2026-07-31",
      granularity: "monthly",
    });

    assert.deepEqual(
      result.map(({ label, value }) => ({ label, value })),
      [
        { label: "Moradia", value: 80 },
        { label: "Alimentação", value: 50 },
        { label: "Sem categoria", value: 20 },
      ]
    );
  } finally {
    await prisma.transaction.deleteMany({ where: { userId } });
    await prisma.category.deleteMany({ where: { userId } });
    await prisma.account.deleteMany({ where: { userId } });
    await prisma.appUser.deleteMany({ where: { id: userId } });
  }
});
