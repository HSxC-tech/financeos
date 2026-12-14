import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { CategoryChart } from "@/components/charts/category-chart";
import { BalanceEvolution } from "@/components/charts/finance/balance-evolution";
import { EmptyState } from "@/components/layout/empty-state";
import { AnalyticsScopeError, AnalyticsService } from "@/lib/analytics/service";
import { requireCurrentUserId } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db/prisma";
import { formatDateBR } from "@/lib/finance/dates";
import { formatBRL, toNumber } from "@/lib/finance/money";
import { accountTypeLabel, transactionTypeLabel } from "@/lib/content/pt-BR/finance";
import { StatCard } from "@/components/elements/finance";

export const dynamic = "force-dynamic";

const toCents = (value: number) => Math.round(value * 100);

export default async function AccountDashboardPage({ params }: { params: Promise<{ accountId: string }> }) {
  const { accountId } = await params;
  const userId = await requireCurrentUserId();
  const account = await prisma.account.findFirst({ where: { id: accountId, userId, deletedAt: null } });
  if (!account) notFound();
  const { startDate, endDate } = currentMonthRange();
  let analytics;
  try {
    analytics = (await new AnalyticsService(prisma).getAccountsAnalytics({ userId, accountIds: [accountId], startDate, endDate, granularity: "daily" })).accounts[0];
  } catch (error) {
    if (error instanceof AnalyticsScopeError) notFound();
    throw error;
  }
  if (!analytics) notFound();
  const transactions = await prisma.transaction.findMany({ where: { userId, accountId, date: { gte: new Date(startDate), lte: endOfDayUtc(endDate) }, deletedAt: null }, orderBy: { date: "desc" }, take: 10 });

  return <div className="grid gap-6">
    <PageHeader content={{ title: account.name, description: `${accountTypeLabel(account.type)} · painel individual da conta.`, help: "Mostra apenas as movimentações desta conta. Transferências ficam separadas de receitas e despesas." }} action={<Link className="button-secondary" href="/accounts">Voltar para contas</Link>} />
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><StatCard label="Saldo atual" cents={toCents(analytics.closingBalance)} tone="plain" /><StatCard label="Saldo de abertura" cents={toCents(analytics.openingBalance)} tone="plain" /><StatCard label="Entradas no período" cents={toCents(analytics.income)} tone="plain" /><StatCard label="Saídas no período" cents={toCents(analytics.expenses)} tone="plain" /></div>
    <div className="grid gap-3 sm:grid-cols-2"><StatCard label="Transferências enviadas" cents={toCents(analytics.transfersOut)} tone="plain" /><StatCard label="Transferências recebidas" cents={toCents(analytics.transfersIn)} tone="plain" /></div>
    <BalanceEvolution openingBalance={analytics.openingBalance} closingBalance={analytics.closingBalance} points={analytics.balanceSeries} />
    <CategoryChart data={analytics.categories.map((category) => ({ name: category.label, total: category.value }))} />
    <section className="card"><h2 className="text-lg font-black">Últimas transações</h2>{transactions.length ? <ul className="mt-3 grid gap-2 text-sm">{transactions.map((item) => <li className="flex justify-between gap-3" key={item.id}><span>{formatDateBR(item.date)} · {item.description} <small className="text-slate-500">({transactionTypeLabel(item.type)})</small></span><strong>{formatBRL(toNumber(item.amount))}</strong></li>)}</ul> : <EmptyState title="Nenhuma transação nesta conta" description="As próximas movimentações aparecerão aqui." />}</section>
  </div>;
}

function currentMonthRange() {
  const now = new Date();
  return { startDate: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString().slice(0, 10), endDate: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).toISOString().slice(0, 10) };
}

function endOfDayUtc(date: string) {
  const value = new Date(date);
  value.setUTCHours(23, 59, 59, 999);
  return value;
}
