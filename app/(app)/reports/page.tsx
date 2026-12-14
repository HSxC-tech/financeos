import { revalidatePath } from "next/cache";
import { requireCurrentUserId } from "@/lib/auth/current-user";
import { createMonthClosingService } from "@/lib/application/reports/month-closing-service";
import { handleReportsAnalytics } from "@/lib/application/analytics/handler";
import { prisma } from "@/lib/db/prisma";
import { AnalyticsFilterBar } from "@/components/analytics/analytics-filter-bar";
import { parseFiltersFromUrl, resolveTransactionStatus } from "@/lib/analytics/analytics-filters";
import { PageHeader } from "@/components/layout/page-header";
import { pageContent } from "@/lib/content/pt-BR/pages";
import { resolveAccountScope } from "@/lib/finance/account-scope";
import { ReportRanking } from "@/components/charts/finance/report-ranking";

const closes = createMonthClosingService();

async function closeMonth(formData: FormData) { "use server"; const userId = await requireCurrentUserId(); await closes.close({ userId, month: String(formData.get("month") || ""), confirmReclose: formData.get("confirmReclose") === "on", accountIds: String(formData.get("accountIds") || "").split(",").filter(Boolean) }); revalidatePath("/reports"); }

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const userId = await requireCurrentUserId();
  const query = await searchParams;
  const filters = parseFiltersFromUrl(query);
  let accountIds: string[];
  try { accountIds = await resolveAccountScope(prisma, { userId, accountIds: filters.accountIds }); }
  catch { accountIds = await resolveAccountScope(prisma, { userId }); }
  const accounts = await prisma.account.findMany({ where: { userId, isActive: true, deletedAt: null }, select: { id: true, name: true }, orderBy: { name: "asc" } });
  const month = filters.startDate.slice(0, 7);
  const status = resolveTransactionStatus(filters.status);
  const where = { userId, accountId: { in: accountIds }, date: { gte: new Date(`${filters.startDate}T00:00:00.000Z`), lte: new Date(`${filters.endDate}T23:59:59.999Z`) }, ...(status ? { status } : {}), deletedAt: null };
  const analyticsQuery = { userId, accountIds, startDate: filters.startDate, endDate: filters.endDate, granularity: filters.granularity, status } as const;
  const [close, transactionCount, reportsAnalytics] = await Promise.all([closes.latest(userId, month, accountIds), prisma.transaction.count({ where }), handleReportsAnalytics(analyticsQuery, prisma)]);
  const drillDownHref = (transactionIds: string[]) => `/transactions?${new URLSearchParams({ ids: transactionIds.join(",") }).toString()}`;

  return (
    <div className="grid gap-6">
      <AnalyticsFilterBar accounts={accounts} basePath="/reports" />
      <PageHeader content={pageContent.reports} />
      <p className="sr-only" data-testid="reports-filtered-transaction-count">{transactionCount}</p>
      <form action={closeMonth} className="grid gap-3 rounded-lg border border-neutral-200 bg-white p-4 sm:flex sm:flex-wrap sm:items-end">
        <input name="accountIds" type="hidden" value={accountIds.join(",")} />
        <div>
          <label className="text-[13px] font-medium text-neutral-700 block mb-1">Mês de fechamento</label>
          <input className="h-9 rounded-md border border-neutral-300 bg-white px-3 text-sm tabular-nums text-neutral-900 focus:border-neutral-900 focus:outline-none" name="month" type="month" defaultValue={month} required />
        </div>
        <label className="text-[13px] font-medium text-neutral-700 flex items-center gap-2 pb-2">
          <input name="confirmReclose" type="checkbox" className="size-4 rounded border-neutral-300" />
          Confirmar nova versão
        </label>
        <button className="h-9 px-3.5 text-sm rounded-md font-medium bg-neutral-900 text-white hover:bg-neutral-800 cursor-pointer" type="submit">
          Fechar mês
        </button>
        {close && <span className="text-[13px] text-neutral-600 pb-2">Versão fechada: <strong>{close.version}</strong></span>}
      </form>
      <section className="rounded-lg border border-neutral-200 bg-white p-4">
        <h2 className="text-sm font-semibold text-neutral-900">Metas</h2>
        <p className="text-[13px] text-neutral-500 mt-1">Gerencie suas metas financeiras e evolução patrimonial em <a href="/goals" className="font-medium text-neutral-900 underline">/goals</a>.</p>
      </section>
      <section className="grid gap-6 lg:grid-cols-2">
        <ReportRanking title="Gastos por categoria" rows={reportsAnalytics.categories} drillDownHref={(row) => drillDownHref(row.transactionIds)} />
        <ReportRanking title="Maiores estabelecimentos" rows={reportsAnalytics.establishments} drillDownHref={(row) => drillDownHref(row.transactionIds)} />
      </section>
      <section className="grid gap-6 lg:grid-cols-2">
        <ReportRanking title="Gastos por dia da semana" rows={reportsAnalytics.weekdays} drillDownHref={(row) => drillDownHref(row.transactionIds)} />
        <ReportRanking title="Ritmo diário" rows={reportsAnalytics.dailyRhythm} drillDownHref={(row) => drillDownHref(row.transactionIds)} />
      </section>
      <section>
        <ReportRanking title="Evolução mensal por categoria" rows={reportsAnalytics.monthlyCategories.flatMap((item) => item.categories.map((row) => ({ ...row, label: `${item.month} — ${row.label}` })))} drillDownHref={(row) => drillDownHref(row.transactionIds)} />
      </section>
    </div>
  );
}
