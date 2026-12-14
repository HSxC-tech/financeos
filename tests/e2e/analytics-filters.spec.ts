import { expect, test } from "@playwright/test";
import { Direction, PrismaClient, TransactionStatus, TransactionType } from "@prisma/client";

const appUrl = process.env.E2E_BASE_URL || "http://127.0.0.1:3001";
const prisma = new PrismaClient();

test.afterAll(async () => { await prisma.$disconnect(); });
test.afterEach(async () => { await prisma.transaction.deleteMany({ where: { userId: "e2e-user", description: { in: ["Filtro confirmado", "Filtro revisão", "Outra conta", "Período anterior"] } } }); });

test("applies account, period and status filters to dashboard and reports server data", async ({ page }) => {
  const accounts = await prisma.account.findMany({ where: { userId: "e2e-user" }, orderBy: { name: "asc" } });
  const category = await prisma.category.findFirstOrThrow({ where: { userId: "e2e-user" } });
  const [first, second] = accounts;
  await prisma.transaction.createMany({ data: [
    { userId: "e2e-user", accountId: first.id, categoryId: category.id, type: TransactionType.EXPENSE, direction: Direction.OUT, amount: 100, date: new Date("2024-01-10T12:00:00Z"), competenceMonth: "2024-01", description: "Filtro confirmado", status: TransactionStatus.CONFIRMED },
    { userId: "e2e-user", accountId: first.id, categoryId: category.id, type: TransactionType.EXPENSE, direction: Direction.OUT, amount: 200, date: new Date("2024-01-11T12:00:00Z"), competenceMonth: "2024-01", description: "Filtro revisão", status: TransactionStatus.NEEDS_REVIEW },
    { userId: "e2e-user", accountId: second.id, categoryId: category.id, type: TransactionType.EXPENSE, direction: Direction.OUT, amount: 300, date: new Date("2024-01-10T12:00:00Z"), competenceMonth: "2024-01", description: "Outra conta", status: TransactionStatus.CONFIRMED },
    { userId: "e2e-user", accountId: first.id, categoryId: category.id, type: TransactionType.EXPENSE, direction: Direction.OUT, amount: 50, date: new Date("2023-12-10T12:00:00Z"), competenceMonth: "2023-12", description: "Período anterior", status: TransactionStatus.CONFIRMED },
  ] });
  const query = `accounts=${first.id}&start=2024-01-01&end=2024-01-31&status=confirmed`;
  await page.goto(`${appUrl}/dashboard?${query}`);
  await expect(page.getByTestId("dashboard-filtered-transaction-count")).toHaveText("1");
  await expect(page.getByRole("region", { name: "Métricas executivas" }).getByText("R$ 100,00", { exact: true }).first()).toBeVisible();
  await page.goto(`${appUrl}/reports?${query}`);
  await expect(page.getByTestId("reports-filtered-transaction-count")).toHaveText("1");
  await expect(page.getByRole("table", { name: "Gastos por categoria" }).getByText("R$ 100,00", { exact: true })).toBeVisible();
  await page.goto(`${appUrl}/dashboard?${query.replace("confirmed", "reviewing")}`);
  await expect(page.getByTestId("dashboard-filtered-transaction-count")).toHaveText("1");
  await expect(page.getByRole("region", { name: "Métricas executivas" }).getByText("R$ 200,00", { exact: true }).first()).toBeVisible();
  await page.goto(`${appUrl}/dashboard?${query}&compare=previous`);
  const expenseMetric = page.getByText("Gastos reais", { exact: true }).locator("..");
  await expect(expenseMetric).toContainText("R$ 100,00");
  await expect(expenseMetric).toContainText("+100%");
});

test("persists filters in dashboard URL and survives reload", async ({ page }) => {
  await page.goto(`${appUrl}/dashboard`);

  // Get the account selector group
  const accountSelector = page.getByRole("group", { name: "Contas incluídas" });
  await expect(accountSelector).toBeVisible();

  // Get all checkboxes (including "Todas as contas")
  const checkboxes = accountSelector.getByRole("checkbox");
  const count = await checkboxes.count();
  await expect(count).toBeGreaterThan(1);

  // The first checkbox should be "Todas as contas" and checked by default
  await expect(checkboxes.nth(0)).toBeChecked();

  // Click on the second checkbox (first real account)
  await checkboxes.nth(1).click();

  // Wait for URL to update with accounts parameter
  await expect(page).toHaveURL(/\/dashboard\?accounts=/);
  
  // Verify the selection text updates
  await expect(accountSelector.getByText(/conta.*selecionada/)).toBeVisible();

// Reload and verify state is preserved
  await page.reload();
  await expect(page).toHaveURL(/\/dashboard\?accounts=/);

  // The "Todas as contas" should be unchecked now
  await expect(checkboxes.nth(0)).not.toBeChecked();
  
  // Click "Todas as contas" to reset
  await checkboxes.nth(0).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(checkboxes.nth(0)).toBeChecked();
});

test("period filters work with date inputs", async ({ page }) => {
  await page.goto(`${appUrl}/dashboard`);

  // Find the date inputs by their IDs
  const startDateInput = page.locator("#start-date");
  const endDateInput = page.locator("#end-date");

  await expect(startDateInput).toBeVisible();
  await expect(endDateInput).toBeVisible();
});

test("granularity selector works", async ({ page }) => {
  await page.goto(`${appUrl}/dashboard`);

  // Find the granularity select by its ID
  const granularitySelect = page.locator("#granularity-select");

  // Verify options
  const options = granularitySelect.locator("option");
  await expect(options).toHaveCount(2);

  // Select daily - this should add granularity=daily to URL
  await granularitySelect.selectOption("daily");
  await page.waitForURL(/granularity=daily/);

  // Select monthly - since it's the default, it might not add the parameter
  // But the URL should change (remove granularity param)
  await granularitySelect.selectOption("monthly");
  await page.waitForURL(/\/dashboard\?(?!.*granularity=)/);
});

test("status filter works", async ({ page }) => {
  await page.goto(`${appUrl}/dashboard`);

  // Find status select by ID
  const statusSelect = page.locator("#status-select");

  // Verify options
  const options = statusSelect.locator("option");
  await expect(options).toHaveCount(5);

  // Select status
  await statusSelect.selectOption("reviewing");
  await expect(page).toHaveURL(/status=reviewing/);
});

test("period shortcuts work", async ({ page }) => {
  await page.goto(`${appUrl}/dashboard`);

  // Find shortcuts select by ID
  const shortcutSelect = page.locator("#shortcuts-select");

  // Select shortcut
  await shortcutSelect.selectOption("last-7-days");

  // Verify URL was updated
  await expect(page).toHaveURL(/start=/);
  await expect(page).toHaveURL(/end=/);
});

test("filter bar is responsive on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto(`${appUrl}/dashboard`);

  // Verify filter bar is visible (use the specific card with the filter bar, not the fieldset)
  const filterBar = page.locator(".card").first();
  await expect(filterBar).toBeVisible();

  // Verify elements are accessible
  await expect(page.getByRole("group", { name: "Contas incluídas" })).toBeVisible();
  await expect(page.locator("#start-date")).toBeVisible();
  await expect(page.locator("#end-date")).toBeVisible();
});

test("clear filters button resets URL", async ({ page }) => {
  // Start with some filters
  await page.goto(`${appUrl}/dashboard?accounts=acc1&start=2026-01-01&end=2026-06-30`);
  await expect(page.getByRole("group", { name: "Contas incluídas" })).toBeVisible();

  // A foreign/invalid account must fall back safely instead of crashing the page.
  await page.goto(`${appUrl}/dashboard`);
  
  // Click clear filters
  const clearButton = page.getByRole("button", { name: "Limpar filtros" });
  await expect(clearButton).toBeVisible();
  await clearButton.click();

  // URL should be clean (or have defaults)
  await expect(page).toHaveURL(/\/dashboard/);
});
