import { Direction, PrismaClient, RecurrenceCadence, RecurrenceStatus } from "@prisma/client";
import { expect, test } from "@playwright/test";

const baseUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";
const prisma = new PrismaClient();

test.afterAll(async () => {
  await prisma.$disconnect();
});

test("dashboard separa déficit operacional de saldo negativo e abre a projeção", async ({ page }) => {
  const userId = "e2e-user";
  let commitmentId: string | undefined;

  try {
    const commitment = await prisma.financialCommitment.create({
      data: {
        scopeKey: `user:${userId}`,
        ownerUserId: userId,
        name: "Compromisso Dashboard E2E",
        direction: Direction.OUT,
        amount: "50000.00",
        cadence: RecurrenceCadence.MONTHLY,
        nextDate: new Date(),
        status: RecurrenceStatus.CONFIRMED,
      },
    });
    commitmentId = commitment.id;

    await page.goto(`${baseUrl}/dashboard`);
    const summary = page.getByTestId("projection-summary");
    await expect(summary).toBeVisible();
    await expect(summary.getByRole("heading", { name: "Próximos meses" })).toBeVisible();
    await expect(summary.getByTestId("projection-summary-month")).toHaveCount(3);
    await expect(summary.getByTestId("projection-summary-critical-month")).toContainText("Menor saldo projetado:");
    await expect(summary.getByTestId("projection-summary-critical-month")).toContainText("−");
    await expect(summary.getByText(/se o padrão atual continuar, seus gastos podem superar suas receitas/i).first()).toBeVisible();
    await expect(summary.getByText(/saldo projetado negativo neste mês/i).first()).toBeVisible();
    await expect(summary.getByText("Sobra prevista", { exact: true })).toHaveCount(0);

    const projectionLink = summary.getByRole("link", { name: "Ver projeção de 6 meses" });
    await expect(projectionLink).toHaveAttribute("href", "/projection");
    await page.setViewportSize({ width: 390, height: 844 });
    const widths = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }));
    expect(widths.content).toBeLessThanOrEqual(widths.viewport);
    await projectionLink.click();
    await expect(page).toHaveURL(/\/projection$/);
    await expect(page.getByRole("heading", { name: "Projeção", exact: true })).toBeVisible();
  } finally {
    if (commitmentId) await prisma.financialCommitment.deleteMany({ where: { id: commitmentId } });
  }
});

test("dashboard mostra valores verificáveis e não alerta insolvência com caixa positivo", async ({ page }) => {
  const userId = "e2e-user";
  const balances = await prisma.account.findMany({ where: { userId }, select: { id: true, currentBalance: true } });
  let commitmentId: string | undefined;
  try {
    await prisma.account.updateMany({ where: { userId }, data: { currentBalance: 0 } });
    const account = await prisma.account.findFirst({ where: { userId, name: "Conta E2E", isActive: true, deletedAt: null } });
    if (!account) throw new Error("Fixture E2E sem conta ativa.");
    await prisma.account.update({ where: { id: account.id }, data: { currentBalance: "2000.00" } });
    const commitment = await prisma.financialCommitment.create({
      data: {
        scopeKey: `user:${userId}`, ownerUserId: userId, name: "Compromisso Dashboard SPEC-PROJ-009",
        direction: Direction.OUT, amount: "500.00", cadence: RecurrenceCadence.MONTHLY,
        nextDate: new Date(), status: RecurrenceStatus.CONFIRMED,
      },
    });
    commitmentId = commitment.id;

    await page.goto(`${baseUrl}/dashboard`);
    const summary = page.getByTestId("projection-summary");
    await expect(summary.getByTestId("projection-summary-month")).toHaveCount(3);
    const firstMonth = summary.getByTestId("projection-summary-month").first();
    const result = firstMonth.getByTestId(/^projection-summary-result-/);
    const cash = firstMonth.getByTestId(/^projection-summary-cash-/);
    const balance = firstMonth.getByTestId(/^projection-summary-balance-/);
    await expect(firstMonth).toContainText("Resultado do mês");
    await expect(firstMonth).toContainText("Variação de caixa");
    await expect(firstMonth).toContainText("Saldo projetado");
    await expect(result).toContainText("500,00");
    await expect(result).toContainText("−");
    await expect(cash).toContainText("500,00");
    await expect(cash).toContainText("−");
    await expect(balance).toContainText("1.500,00");
    await expect(summary.getByTestId("projection-summary-critical-month")).toContainText("Menor saldo projetado:");
    await expect(summary.getByText(/saldo projetado negativo neste mês/i)).toHaveCount(0);
    await expect(summary.getByText(/se o padrão atual continuar, seus gastos podem superar suas receitas/i).first()).toBeVisible();
  } finally {
    if (commitmentId) await prisma.financialCommitment.deleteMany({ where: { id: commitmentId } });
    for (const balance of balances) await prisma.account.update({ where: { id: balance.id }, data: { currentBalance: balance.currentBalance } });
  }
});

test("dashboard não apresenta zero quando não há dados para estimar", async ({ page }) => {
  await page.goto(`${baseUrl}/dashboard`);
  const summary = page.getByTestId("projection-summary");
  await expect(summary).toBeVisible();
  await expect(summary).toContainText("Ainda não há dados suficientes para mostrar uma estimativa.");
  await expect(summary).not.toContainText("R$ 0,00");
});
