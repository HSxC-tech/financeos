import { PrismaClient, AccountType, CategoryKind, TransactionType, Direction, ReviewStatus } from "@prisma/client";

const prisma = new PrismaClient();
const userId = process.env.DEV_USER_ID || "dev-user";

async function main() {
  const databaseUrl = new URL(process.env.DATABASE_URL || "file:///");
  if (!["localhost", "127.0.0.1"].includes(databaseUrl.hostname) || databaseUrl.pathname !== "/financeos_demo") {
    throw new Error("The demo seed requires a local financeos_demo database");
  }

  await prisma.appUser.upsert({
    where: { id: userId },
    update: {},
    create: { id: userId, email: "dev@financeos.local", name: "Alex Demo" },
  });

  const account = await prisma.account.upsert({
    where: { id: "dev-account-inter" },
    update: {},
    create: {
      id: "dev-account-inter",
      userId,
      name: "Conta principal",
      type: AccountType.CHECKING,
      initialBalance: 0,
      currentBalance: 0,
    },
  });

  const categoryData = [
    { name: "Trabalho", kind: CategoryKind.INCOME },
    { name: "Alimentacao", kind: CategoryKind.EXPENSE },
    { name: "Moradia", kind: CategoryKind.EXPENSE },
    { name: "Transporte", kind: CategoryKind.EXPENSE },
    { name: "Educacao", kind: CategoryKind.EXPENSE },
    { name: "Assinaturas", kind: CategoryKind.EXPENSE },
    { name: "Investimentos", kind: CategoryKind.INVESTMENT },
    { name: "Transferencia", kind: CategoryKind.TRANSFER },
  ];

  const categories = new Map<string, string>();
  for (const data of categoryData) {
    const category = await prisma.category.upsert({
      where: { userId_name_kind: { userId, name: data.name, kind: data.kind } },
      update: {},
      create: { userId, name: data.name, kind: data.kind, isDefault: true },
    });
    categories.set(data.name, category.id);
  }

  const year = new Date().getFullYear();
  for (let monthIndex = 0; monthIndex < 12; monthIndex++) {
    const month = `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
    const variation = (monthIndex * 7) % 11;
    const categoryId = categories.get("Alimentacao")!;
    await prisma.budget.upsert({
      where: { userId_categoryId_month: { userId, categoryId, month } },
      create: { userId, categoryId, month, limit: 950 },
      update: { limit: 950 },
    });

    const examples = [
      ["income-internship", 1, "Trabalho", "Salário demonstrativo", 4600 + monthIndex * 35, TransactionType.INCOME],
      ["income-freelance", 5, "Trabalho", "Projeto avulso", 180 + variation * 55, TransactionType.INCOME],
      ["expense-rent", 6, "Moradia", "Aluguel", 1650, TransactionType.EXPENSE],
      ["expense-ifood", 8, "Alimentacao", "Compras no mercado", 670 + variation * 24, TransactionType.EXPENSE],
      ["expense-transit", 10, "Transporte", "Transporte mensal", 190 + variation * 11, TransactionType.EXPENSE],
      ["expense-chatgpt", 12, "Assinaturas", "Assinatura mensal", 75, TransactionType.EXPENSE],
      ["expense-meal", 15, "Alimentacao", "Almoço fora", 55 + variation * 14, TransactionType.EXPENSE],
      ["expense-course", 18, "Educacao", "Curso online", 90 + variation * 18, TransactionType.EXPENSE],
      ["expense-utilities", 22, "Moradia", "Energia e água", 235 + variation * 19, TransactionType.EXPENSE],
      ["investment-tesouro", 25, "Investimentos", "Aporte mensal", 350 + monthIndex * 25, TransactionType.INVESTMENT],
    ] as const;

    for (const [key, day, category, description, amount, type] of examples) {
      const id = `seed-transaction-${key}-${month}`;
      const data = {
        userId,
        accountId: account.id,
        categoryId: categories.get(category),
        type,
        direction: type === TransactionType.INCOME ? Direction.IN : Direction.OUT,
        amount,
        date: new Date(Date.UTC(year, monthIndex, day, 12)),
        competenceMonth: month,
        description,
        normalizedDescription: description.normalize("NFD").replace(/\p{M}/gu, "").toUpperCase(),
        isInvestment: type === TransactionType.INVESTMENT,
        confidenceScore: 1,
        reviewStatus: ReviewStatus.REVIEWED,
      };
      await prisma.transaction.upsert({ where: { id }, update: data, create: { id, ...data } });
    }
  }

  const transactions = await prisma.transaction.findMany({ where: { userId, accountId: account.id, deletedAt: null } });
  const currentBalance = transactions.reduce((total, transaction) => {
    // Ledger deterministico: entrada soma, saida subtrai, neutro preserva o saldo.
    const amount = Number(transaction.amount);
    if (transaction.direction === Direction.IN) return total + amount;
    if (transaction.direction === Direction.OUT) return total - amount;
    return total;
  }, 0);

  await prisma.account.update({
    where: { id: account.id },
    data: { currentBalance },
  });
}

main()
  .then(async () => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
