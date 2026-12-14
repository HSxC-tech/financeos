import { Direction, PrismaClient, RecurrenceCadence, RecurrenceStatus, TransactionStatus, TransactionType } from "@prisma/client";
import { expect, test } from "@playwright/test";

const baseUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";
const prisma = new PrismaClient();

test("negative account balance stays signed in projection, dashboard and simulation", async ({ page }) => {
  const userId = "e2e-user";
  const accounts = await prisma.account.findMany({ where: { userId, isActive: true, deletedAt: null }, select: { id: true, currentBalance: true } });
  const account = accounts[0];
  if (!account) throw new Error("Fixture sem conta ativa.");
  const month = monthInFinanceTimezone(new Date());
  let commitmentId: string | undefined;
  try {
    await prisma.account.updateMany({ where: { id: { in: accounts.map((item) => item.id) } }, data: { currentBalance: 0 } });
    await prisma.account.update({ where: { id: account.id }, data: { currentBalance: "-100.00" } });
    await page.goto(`${baseUrl}/projection`);
    const balance = page.getByTestId(`projection-desktop-closingBalanceCents-${month}`);
    await expect(balance).toContainText("100,00");
    await expect(balance).toContainText("−");
    await page.getByLabel("Valor total da compra").fill("30.00");
    await page.getByLabel("Quantidade de parcelas").fill("1");
    await page.getByRole("button", { name: "Simular compra" }).click();
    await expect(page.getByTestId(`purchase-comparison-${month}`)).toContainText("130,00");
    await expect(page.getByRole("status").filter({ hasText: "Primeiro mês com saldo projetado negativo" })).toBeVisible();
    await page.getByRole("button", { name: "Limpar simulação" }).click();
    await expect(balance).toContainText("−");
    await expect(balance).toContainText("100,00");
    const commitment = await prisma.financialCommitment.create({ data: {
      scopeKey: `user:${userId}`, ownerUserId: userId, name: "Synthetic negative-balance regression",
      direction: Direction.OUT, amount: "1.00", cadence: RecurrenceCadence.MONTHLY,
      nextDate: new Date(`${shiftMonth(month, 1)}-10T12:00:00.000Z`), status: RecurrenceStatus.CONFIRMED,
    } });
    commitmentId = commitment.id;
    await page.goto(`${baseUrl}/dashboard`);
    const summary = page.getByTestId("projection-summary");
    await expect(summary.getByTestId(/^projection-summary-balance-/).first()).toContainText("101,00");
    await expect(summary.getByTestId(/^projection-summary-balance-/).first()).toContainText("−");
    await expect(summary.getByText(/saldo projetado negativo neste mês/i).first()).toBeVisible();
  } finally {
    if (commitmentId) await prisma.financialCommitment.deleteMany({ where: { id: commitmentId } });
    for (const item of accounts) await prisma.account.update({ where: { id: item.id }, data: { currentBalance: item.currentBalance } });
  }
});

test.afterAll(async () => {
  await prisma.$disconnect();
});

function monthInFinanceTimezone(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(date);
  return `${parts.find((part) => part.type === "year")!.value}-${parts.find((part) => part.type === "month")!.value}`;
}

function shiftMonth(month: string, offset: number) {
  const [year, monthNumber] = month.split("-").map(Number);
  const next = new Date(Date.UTC(year, monthNumber - 1 + offset, 1));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}`;
}

test("projeção exibe seis meses, origem estimada e layout responsivo", async ({ page }) => {
  const userId = "e2e-user";
  const account = await prisma.account.findFirstOrThrow({ where: { userId, name: "Conta E2E" } });
  const category = await prisma.category.findFirstOrThrow({ where: { userId, name: "Categoria E2E" } });
  const currentMonth = monthInFinanceTimezone(new Date());
  const historyMonths = [shiftMonth(currentMonth, -3), shiftMonth(currentMonth, -2), shiftMonth(currentMonth, -1)];
  const transactionIds: string[] = [];
  let commitmentId: string | undefined;

  try {
    for (const [index, month] of historyMonths.entries()) {
      const transaction = await prisma.transaction.create({
        data: {
          userId,
          accountId: account.id,
          categoryId: category.id,
          type: TransactionType.EXPENSE,
          direction: Direction.OUT,
          amount: ["100.00", "150.00", "120.00"][index],
          currency: "BRL",
          date: new Date(`${month}-10T12:00:00.000Z`),
          competenceMonth: month,
          description: "Projeção E2E sintética",
          status: TransactionStatus.CONFIRMED,
        },
      });
      transactionIds.push(transaction.id);
    }

    const nextDate = new Date();
    nextDate.setDate(nextDate.getDate() + 3);
    const commitment = await prisma.financialCommitment.create({
      data: {
        scopeKey: `user:${userId}`,
        ownerUserId: userId,
        name: "Compromisso E2E sintético",
        direction: Direction.OUT,
        amount: "75.00",
        cadence: RecurrenceCadence.MONTHLY,
        nextDate,
        status: RecurrenceStatus.CONFIRMED,
      },
    });
    commitmentId = commitment.id;

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`${baseUrl}/projection`);
    await expect(page.getByRole("heading", { name: "Projeção", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Evolução do saldo projetado" })).toHaveCount(1);
    await expect(page.getByTestId("projection-desktop-table")).toBeVisible();
    await expect(page.locator('[data-testid^="month-label-"]')).toHaveCount(6);
    await page.getByTestId(`month-label-${shiftMonth(currentMonth, 1)}`).click();
    const estimatedGroup = page.getByTestId(`month-group-${shiftMonth(currentMonth, 1)}-estimated`);
    await expect(estimatedGroup).toBeVisible();
    await expect(estimatedGroup.getByTestId("estimated-badge")).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByTestId("projection-mobile-cards")).toBeVisible();
    await expect(page.getByTestId("projection-desktop-table")).toBeHidden();
    await expect(page.locator('[data-testid^="month-label-"]')).toHaveCount(6);
    const widths = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }));
    expect(widths.content).toBeLessThanOrEqual(widths.viewport);
  } finally {
    if (commitmentId) await prisma.financialCommitment.deleteMany({ where: { id: commitmentId } });
    if (transactionIds.length) await prisma.transaction.deleteMany({ where: { id: { in: transactionIds } } });
  }
});

test("projeção mostra resultado, variação e saldo calculados em desktop e mobile", async ({ page }) => {
  const userId = "e2e-user";
  const account = await prisma.account.findFirstOrThrow({ where: { userId, name: "Conta E2E" } });
  const balances = await prisma.account.findMany({ where: { userId }, select: { id: true, currentBalance: true } });
  const category = await prisma.category.findFirstOrThrow({ where: { userId, name: "Categoria E2E" } });
  const month = monthInFinanceTimezone(new Date());
  const txIds: string[] = [];

  try {
    await prisma.account.updateMany({ where: { userId }, data: { currentBalance: 0 } });
    // currentBalance já incorpora os lançamentos realizados: 2.000 de abertura - 500 líquidos = 1.500.
    await prisma.account.update({ where: { id: account.id }, data: { currentBalance: "1500.00" } });
    const entries = [
      { type: TransactionType.INCOME, direction: Direction.IN, amount: "3000.00", description: "Fixture renda SPEC-PROJ-009", isInvestment: false },
      { type: TransactionType.EXPENSE, direction: Direction.OUT, amount: "2000.00", description: "Fixture gasto SPEC-PROJ-009", isInvestment: false },
      { type: TransactionType.INVESTMENT, direction: Direction.OUT, amount: "1500.00", description: "Fixture investimento SPEC-PROJ-009", isInvestment: true },
    ] as const;
    for (const entry of entries) {
      const tx = await prisma.transaction.create({ data: {
        userId, accountId: account.id, categoryId: category.id, type: entry.type, direction: entry.direction,
        amount: entry.amount, currency: "BRL", date: new Date(), competenceMonth: month,
        description: entry.description, status: TransactionStatus.CONFIRMED, isInvestment: entry.isInvestment,
      } });
      txIds.push(tx.id);
    }

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`${baseUrl}/projection`);
    const resultCell = page.getByTestId(`projection-desktop-resultCents-${month}`);
    const cashCell = page.getByTestId(`projection-desktop-cashSurplusCents-${month}`);
    const balanceCell = page.getByTestId(`projection-desktop-closingBalanceCents-${month}`);
    await expect(resultCell).toContainText("1.000,00");
    await expect(cashCell).toContainText("500,00");
    await expect(cashCell).toContainText("−");
    await expect(balanceCell).toContainText("1.500,00");
    await expect(page.getByText("Sobra prevista", { exact: true })).toHaveCount(0);
    await expect(page.getByRole("status", { name: /saldo projetado negativo/i })).toHaveCount(0);

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByTestId(`projection-mobile-result-${month}`)).toContainText("1.000,00");
    const mobileCash = page.getByTestId(`projection-mobile-cash-${month}`);
    await expect(mobileCash).toContainText("500,00");
    await expect(mobileCash).toContainText("−");
    await expect(page.getByTestId(`projection-mobile-balance-${month}`)).toContainText("1.500,00");
  } finally {
    if (txIds.length) await prisma.transaction.deleteMany({ where: { id: { in: txIds } } });
    for (const balance of balances) await prisma.account.update({ where: { id: balance.id }, data: { currentBalance: balance.currentBalance } });
  }
});

test("PROJ-010 simula compra, faixa e parcelas futuras sem criar registros financeiros", async ({ page }) => {
  const userId = "e2e-user";
  const account = await prisma.account.findFirstOrThrow({ where: { userId, name: "Conta E2E" } });
  const category = await prisma.category.findFirstOrThrow({ where: { userId, name: "Categoria E2E" } });
  const currentMonth = monthInFinanceTimezone(new Date());
  const historyMonths = [shiftMonth(currentMonth, -3), shiftMonth(currentMonth, -2), shiftMonth(currentMonth, -1)];
  const txIds: string[] = [];
  const originalAccountBalance = account.currentBalance;
  const financialCounts = async () => Promise.all([
    prisma.transaction.count({ where: { userId } }),
    prisma.financialCommitment.count({ where: { ownerUserId: userId } }),
    prisma.creditCardPurchase.count({ where: { transaction: { userId } } }),
    prisma.creditCardInstallment.count({ where: { purchase: { transaction: { userId } } } }),
    prisma.debtInstallment.count({ where: { debtAccount: { ownerUserId: userId } } }),
  ]);

  try {
    for (const [index, month] of historyMonths.entries()) {
      const tx = await prisma.transaction.create({ data: {
        userId, accountId: account.id, categoryId: category.id, type: TransactionType.EXPENSE,
        direction: Direction.OUT, amount: ["100.00", "150.00", "120.00"][index], currency: "BRL",
        date: new Date(`${month}-10T12:00:00.000Z`), competenceMonth: month,
        description: `Fixture sintética faixa PROJ-010 ${index}`, status: TransactionStatus.CONFIRMED,
      } });
      txIds.push(tx.id);
    }

    const before = await financialCounts();
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`${baseUrl}/projection`);
    await expect(page.getByText("Faixa baseada nos gastos registrados. O resultado real pode ficar fora dela.")).toBeVisible();
    await expect(page.getByText("Mínimo:").first()).toBeVisible();
    await expect(page.getByText("Máximo:").first()).toBeVisible();
    await expect(page.getByText("Previsão-base:").first()).toBeVisible();

    const months = Array.from({ length: 6 }, (_, index) => shiftMonth(currentMonth, index));
    const originalBalance = await page.getByTestId(`projection-desktop-closingBalanceCents-${months[4]}`).textContent();
    const rangeMinBefore = await page.getByTestId(`projection-range-min-${months[4]}`).textContent();
    const rangeBaseBefore = await page.getByTestId(`projection-range-base-${months[4]}`).textContent();
    const rangeMaxBefore = await page.getByTestId(`projection-range-max-${months[4]}`).textContent();
    await prisma.account.update({ where: { id: account.id }, data: { currentBalance: originalAccountBalance.plus("100000.00") } });
    await page.getByLabel("Valor total da compra").fill("10000000.00");
    await page.getByLabel("Quantidade de parcelas").fill("8");
    await page.getByLabel("Mês da primeira parcela").selectOption(months[4]);
    await page.getByRole("button", { name: "Simular compra" }).click();
    const comparison = page.getByTestId(`purchase-comparison-${months[4]}`);
    await expect(comparison).toContainText("Saldo antes:");
    await expect(comparison).toContainText("Saldo depois:");
    await expect(comparison).toContainText("Redução:");
    if (originalBalance) await expect(comparison).toContainText(originalBalance);
    await expect(comparison).toContainText("1.250.000,00");
    await expect(page.getByTestId(`projection-range-min-${months[4]}`)).not.toHaveText(rangeMinBefore ?? "");
    await expect(page.getByTestId(`projection-range-base-${months[4]}`)).not.toHaveText(rangeBaseBefore ?? "");
    await expect(page.getByTestId(`projection-range-max-${months[4]}`)).not.toHaveText(rangeMaxBefore ?? "");
    await expect(page.getByRole("status").filter({ hasText: "Primeiro mês com saldo projetado negativo" })).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "6 parcelas" })).toContainText("7.500.000,00");
    await expect(page.getByRole("status").filter({ hasText: "6 parcelas" })).toContainText("não está totalmente coberto");
    expect(await financialCounts()).toEqual(before);

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByTestId(`purchase-comparison-${months[4]}`)).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "Primeiro mês com saldo projetado negativo" })).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "6 parcelas" })).toBeVisible();
    const widths = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }));
    expect(widths.content).toBeLessThanOrEqual(widths.viewport);

    await page.getByRole("button", { name: "Limpar simulação" }).click();
    await expect(page.getByTestId(`purchase-comparison-${months[4]}`)).toHaveCount(0);
    expect(await page.getByTestId(`projection-desktop-closingBalanceCents-${months[4]}`).textContent()).toEqual(originalBalance);
    expect(await financialCounts()).toEqual(before);
  } finally {
    await prisma.account.update({ where: { id: account.id }, data: { currentBalance: originalAccountBalance } });
    if (txIds.length) await prisma.transaction.deleteMany({ where: { id: { in: txIds } } });
  }
});

test("PROJ-010 não apresenta faixa ou saldo simulado sem contas ativas", async ({ page }) => {
  const userId = "e2e-user";
  const accounts = await prisma.account.findMany({ where: { userId }, select: { id: true, isActive: true } });
  try {
    await prisma.account.updateMany({ where: { userId }, data: { isActive: false } });
    await page.goto(`${baseUrl}/projection`);
    const range = page.getByRole("region", { name: "Faixa de saldo projetado" });
    await expect(range).toContainText("Saldo projetado indisponível sem uma conta ativa.");
    await expect(range.locator("[data-testid^='projection-range-']")).toHaveCount(0);
    await expect(page.getByText("A simulação de saldo precisa de pelo menos uma conta ativa.")).toBeVisible();
    await expect(page.getByLabel("Valor total da compra")).toBeDisabled();
    await expect(page.getByLabel("Quantidade de parcelas")).toBeDisabled();
    await expect(page.getByLabel("Mês da primeira parcela")).toBeDisabled();
    await expect(page.getByRole("button", { name: "Simular compra" })).toBeDisabled();
    await expect(page.getByTestId(/purchase-comparison-/)).toHaveCount(0);
  } finally {
    for (const account of accounts) {
      await prisma.account.update({ where: { id: account.id }, data: { isActive: account.isActive } });
    }
  }
});
