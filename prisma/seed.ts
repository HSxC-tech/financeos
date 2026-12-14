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

  const now = new Date();
  for (let offset = -5; offset <= 0; offset++) {
    const date = new Date(Date.UTC(now.getFullYear(), now.getMonth() + offset, 1, 12));
    const month = date.toISOString().slice(0, 7);
    const categoryId = categories.get("Alimentacao")!;
    await prisma.budget.upsert({
      where: { userId_categoryId_month: { userId, categoryId, month } },
      create: { userId, categoryId, month, limit: 1100 },
      update: { limit: 1100 },
    });
    const seedTransactions = [
      {
        id: "seed-transaction-income-internship",
        userId,
        accountId: account.id,
        categoryId: categories.get("Trabalho"),
        type: TransactionType.INCOME,
        direction: Direction.IN,
        amount: 5200,
        date,
        competenceMonth: month,
        description: "Salário fictício",
        normalizedDescription: "SALARIO FICTICIO",
        confidenceScore: 1,
        reviewStatus: ReviewStatus.REVIEWED,
      },
      {
        id: "seed-transaction-expense-ifood",
        userId,
        accountId: account.id,
        categoryId: categories.get("Alimentacao"),
        type: TransactionType.EXPENSE,
        direction: Direction.OUT,
        amount: 830 + offset * 45,
        date,
        competenceMonth: month,
        description: "PIX IFOOD",
        normalizedDescription: "PIX IFOOD",
        confidenceScore: 0.98,
        reviewStatus: ReviewStatus.AUTO_CONFIRMED,
      },
      {
        id: "seed-transaction-expense-chatgpt",
        userId,
        accountId: account.id,
        categoryId: categories.get("Assinaturas"),
        type: TransactionType.EXPENSE,
        direction: Direction.OUT,
        amount: 120,
        date,
        competenceMonth: month,
        description: "CHATGPT PLUS",
        normalizedDescription: "CHATGPT PLUS",
        confidenceScore: 0.99,
        reviewStatus: ReviewStatus.AUTO_CONFIRMED,
      },
      {
        id: "seed-transaction-investment-tesouro",
        userId,
        accountId: account.id,
        categoryId: categories.get("Investimentos"),
        type: TransactionType.INVESTMENT,
        direction: Direction.OUT,
        amount: 650,
        date,
        competenceMonth: month,
        description: "Aporte Tesouro Selic/FIIs",
        normalizedDescription: "APORTE TESOURO SELIC FIIS",
        isInvestment: true,
        confidenceScore: 1,
        reviewStatus: ReviewStatus.REVIEWED,
      },
    ];

    for (const transaction of seedTransactions) {
      transaction.id += "-" + month;
      await prisma.transaction.upsert({
        where: { id: transaction.id },
        update: transaction,
        create: transaction,
      });
    }
  }

  const seedRules = [
    { id: "seed-rule-ifood", userId, pattern: "IFOOD", matchType: "contains", categoryId: categories.get("Alimentacao"), transactionType: TransactionType.EXPENSE, confidence: 0.98 },
    { id: "seed-rule-uber", userId, pattern: "UBER", matchType: "contains", categoryId: categories.get("Transporte"), transactionType: TransactionType.EXPENSE, confidence: 0.96 },
    { id: "seed-rule-chatgpt", userId, pattern: "CHATGPT", matchType: "contains", categoryId: categories.get("Assinaturas"), transactionType: TransactionType.EXPENSE, confidence: 0.99 },
    { id: "seed-rule-google", userId, pattern: "GOOGLE", matchType: "contains", categoryId: categories.get("Assinaturas"), transactionType: TransactionType.EXPENSE, confidence: 0.92 },
    { id: "seed-rule-tesouro", userId, pattern: "TESOURO", matchType: "contains", categoryId: categories.get("Investimentos"), transactionType: TransactionType.INVESTMENT, confidence: 0.98 },
  ];

  for (const rule of seedRules) {
    await prisma.classificationRule.upsert({
      where: { id: rule.id },
      update: rule,
      create: rule,
    });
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


