import { prisma } from "@/lib/db/prisma";
import { requireCurrentUserId } from "@/lib/auth/current-user";
import { resolveAccountScope } from "@/lib/finance/account-scope";
import { buildTransactionListWhere, resolveTransactionListFilters } from "@/lib/finance/transaction-list-filters";

const quote = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const userId = await requireCurrentUserId();
  const filters = resolveTransactionListFilters(Object.fromEntries(params.entries()));
  const accountIds = await resolveAccountScope(prisma, { userId, accountIds: filters.accountIds });
  const where = buildTransactionListWhere(userId, accountIds, filters);
  const transactions = await prisma.transaction.findMany({ where, include: { account: true, category: true }, orderBy: { date: "desc" } });
  const csv = [["Data", "Descrição", "Conta", "Categoria", "Tipo", "Status", "Valor"], ...transactions.map((item) => [item.date.toISOString().slice(0, 10), item.description, item.account.name, item.category?.name || "", item.type, item.status, item.amount.toString()])].map((row) => row.map(quote).join(";")).join("\n");
  return new Response(`\uFEFF${csv}`, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": "attachment; filename=transacoes.csv" } });
}
