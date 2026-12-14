import Link from "next/link";
import { prisma } from "@/lib/db/prisma";
import { requireCurrentUserId } from "@/lib/auth/current-user";
import { CategoryChart } from "@/components/charts/category-chart";
import { PageHeader } from "@/components/layout/page-header";
import { pageContent } from "@/lib/content/pt-BR/pages";
import { EmptyState } from "@/components/layout/empty-state";
import { emptyStateContent } from "@/lib/content/pt-BR/empty-states";
import { resolveAccountScope } from "@/lib/finance/account-scope";
import { AnalyticsFilterBar } from "@/components/analytics/analytics-filter-bar";
import { parseFiltersFromUrl, resolveComparisonPeriod, resolveTransactionStatus } from "@/lib/analytics/analytics-filters";
import { handleAnalyticsQuery } from "@/lib/application/analytics/handler";
import { ExecutiveMetrics } from "@/components/dashboard/executive-metrics";
import { CashFlowChart } from "@/components/charts/finance/cash-flow-chart";
import { BalanceEvolution } from "@/components/charts/finance/balance-evolution";
import { BudgetRiskSummary } from "@/components/dashboard/budget-risk-summary";
import { AnalyticsService } from "@/lib/analytics/service";
import { createBudgetService } from "@/lib/application/budgets/budget-service";
import { ProjectionSummary } from "@/components/dashboard/projection-summary";

type DashboardQuery = Record<string, string | string[] | undefined>;

export async function DashboardAnalytics({ query }: { query: DashboardQuery }) {
  try {
    const userId = await requireCurrentUserId();
    const filters = parseFiltersFromUrl(query);
    let accountIds: string[];
    try {
      accountIds = await resolveAccountScope(prisma, { userId, accountIds: filters.accountIds });
    } catch {
      accountIds = await resolveAccountScope(prisma, { userId });
    }

    const endDate = new Date(`${filters.endDate}T23:59:59.999Z`);
    const status = resolveTransactionStatus(filters.status);
    const analyticsQuery = {
      userId,
      accountIds,
      startDate: filters.startDate,
      endDate: filters.endDate,
      granularity: filters.granularity,
      compareWith: filters.compareWith,
      status,
    } as const;
    const where = {
      userId,
      accountId: { in: accountIds },
      date: { gte: new Date(`${filters.startDate}T00:00:00.000Z`), lte: endDate },
      ...(status ? { status } : {}),
      deletedAt: null,
    };
    const analyticsService = new AnalyticsService(prisma);
    const [accounts, transactionCount, analytics, accountAnalytics, categories, budgets] = await Promise.all([
      prisma.account.findMany({ where: { userId, isActive: true, deletedAt: null }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
      prisma.transaction.count({ where }),
      handleAnalyticsQuery(analyticsQuery, prisma),
      analyticsService.getAccountsAnalytics(analyticsQuery),
      analyticsService.getCategoryBreakdown(analyticsQuery),
      createBudgetService(prisma).list(userId, filters.startDate.slice(0, 7), accountIds),
    ]);
    const comparisonAccounts = analytics.comparison
      ? await analyticsService.getAccountsAnalytics({
          ...analyticsQuery,
          ...resolveComparisonPeriod(filters.compareWith!, filters.startDate, filters.endDate),
          compareWith: undefined,
        })
      : undefined;
    const balanceTotals = accountAnalytics.consolidated;
    const executiveTotals = {
      ...analytics.totals,
      openingBalance: balanceTotals.openingBalance,
      closingBalance: balanceTotals.closingBalance,
    };
    const comparisonTotals = analytics.comparison && comparisonAccounts ? {
      ...analytics.comparison.totals,
      openingBalance: comparisonAccounts.consolidated.openingBalance,
      closingBalance: comparisonAccounts.consolidated.closingBalance,
    } : undefined;
    const transactionQuery = new URLSearchParams({
      startDate: filters.startDate,
      endDate: filters.endDate,
      accounts: accountIds.join(","),
    });

    return (
      <div className="grid gap-6">
        <AnalyticsFilterBar accounts={accounts} basePath="/dashboard" />
        <PageHeader content={pageContent.dashboard} />
        <p className="sr-only" data-testid="dashboard-filtered-transaction-count">{transactionCount}</p>
        {transactionCount === 0 && <EmptyState {...emptyStateContent.dashboard} />}
        <ExecutiveMetrics totals={executiveTotals} comparison={comparisonTotals} />
        <ProjectionSummary userId={userId} accountIds={accountIds} />
        <section className="grid gap-6 lg:grid-cols-2">
          <CashFlowChart labels={analytics.series.labels} income={analytics.series.income} expenses={analytics.series.expenses} drillDownHref={`/transactions?${transactionQuery.toString()}`} />
          <BalanceEvolution openingBalance={balanceTotals.openingBalance} closingBalance={balanceTotals.closingBalance} points={balanceTotals.balanceSeries} />
          <CategoryChart data={categories.map((item) => ({ name: item.label, total: item.value }))} />
          <BudgetRiskSummary budgets={budgets} />
        </section>
        <div className="card">
          <h2 className="text-lg font-black">Próximas ações</h2>
          <ul className="mt-3 list-disc pl-5 text-sm text-slate-600">
            <li><Link className="font-bold text-blue-700 underline" href="/imports">Importar um extrato</Link> para atualizar o acompanhamento.</li>
            <li><Link className="font-bold text-blue-700 underline" href="/transactions">Revisar transações</Link> sem categoria.</li>
          </ul>
        </div>
      </div>
    );
  } catch {
    return (
      <section className="card grid gap-3" role="alert" aria-live="assertive">
        <h1 className="text-xl font-black">Não foi possível carregar o dashboard</h1>
        <p className="text-sm text-slate-600">Tente atualizar a página. Se o problema continuar, verifique a conexão com o banco local.</p>
        <Link className="btn w-fit" href="/dashboard">Tentar novamente</Link>
      </section>
    );
  }
}

export function DashboardAnalyticsLoading() {
  return (
    <div className="grid gap-6" aria-busy="true" aria-label="Carregando dashboard">
      <div className="h-20 animate-pulse rounded-2xl bg-slate-200" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {["m1", "m2", "m3", "m4"].map((key) => <div className="h-28 animate-pulse rounded-2xl bg-slate-200" key={key} />)}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        {["c1", "c2", "c3", "c4"].map((key) => <div className="h-80 animate-pulse rounded-2xl bg-slate-200" key={key} />)}
      </div>
    </div>
  );
}
