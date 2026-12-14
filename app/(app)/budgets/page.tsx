import { CategoryKind } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { AccountScopeSelector } from "@/components/accounts/account-scope-selector";
import { PageHeader } from "@/components/layout/page-header";
import { createBudgetService } from "@/lib/application/budgets/budget-service";
import { requireCurrentUserId } from "@/lib/auth/current-user";
import { pageContent } from "@/lib/content/pt-BR/pages";
import { prisma } from "@/lib/db/prisma";
import { resolveAccountScope } from "@/lib/finance/account-scope";
import { BudgetItemRow } from "@/components/budgets/budget-item-row";
import { CreateBudgetForm } from "@/components/budgets/create-budget-form";
import { BudgetMonthFilter } from "@/components/budgets/budget-month-filter";

export const dynamic = "force-dynamic";

const budgetService = createBudgetService();

async function saveBudgetAction(formData: FormData) {
  "use server";
  try {
    const userId = await requireCurrentUserId();
    const limit = Number(formData.get("limit"));
    await budgetService.upsert({
      userId,
      categoryId: String(formData.get("categoryId") || ""),
      month: String(formData.get("month") || ""),
      limit,
    });
    revalidatePath("/budgets");
    return { success: true, updatedLimit: limit };
  } catch {
    return { success: false, error: "Não foi possível salvar o orçamento." };
  }
}

async function removeBudgetAction(formData: FormData) {
  "use server";
  try {
    const userId = await requireCurrentUserId();
    await budgetService.remove({ userId, budgetId: String(formData.get("budgetId") || "") });
    revalidatePath("/budgets");
    return { success: true };
  } catch {
    return { success: false, error: "Não foi possível remover o orçamento." };
  }
}

export default async function BudgetsPage({ searchParams }: { searchParams: Promise<{ accounts?: string; month?: string }> }) {
  const userId = await requireCurrentUserId();
  const query = await searchParams;
  const month = /^\d{4}-\d{2}$/.test(query.month || "") ? query.month! : new Date().toISOString().slice(0, 7);
  const selectedAccountIds = await resolveAccountScope(prisma, { userId, accountIds: query.accounts?.split(",").filter(Boolean) });
  const [categories, budgets, accounts] = await Promise.all([
    prisma.category.findMany({ where: { userId, kind: CategoryKind.EXPENSE, isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    budgetService.list(userId, month, selectedAccountIds),
    prisma.account.findMany({ where: { userId, isActive: true, deletedAt: null }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);

  const serializedBudgets = budgets.map((b) => ({
    id: b.id,
    category: { id: b.category.id, name: b.category.name },
    progress: {
      actual: b.progress.actual,
      planned: b.progress.planned,
      remaining: b.progress.remaining,
      overBudget: b.progress.overBudget,
      utilization: b.progress.utilization,
      percentage: b.progress.utilization,
    },
  }));

  return (
    <div className="grid gap-6">
      <PageHeader content={pageContent.budgets} action={<AccountScopeSelector accounts={accounts} selectedIds={selectedAccountIds} />} />
      <BudgetMonthFilter initialMonth={month} />
      <CreateBudgetForm categories={categories} month={month} onSaveAction={saveBudgetAction} />
      <section className="rounded-lg border border-neutral-200 bg-white p-5">
        <h2 className="text-base font-semibold text-neutral-900">Orçamentos de {month}</h2>
        <div className="mt-3 grid gap-2">
          {serializedBudgets.length ? (
            serializedBudgets.map((budget) => (
              <BudgetItemRow
                key={budget.id}
                budget={budget}
                month={month}
                onSaveAction={saveBudgetAction}
                onRemoveAction={removeBudgetAction}
              />
            ))
          ) : (
            <p className="text-[13px] text-neutral-500">
              Nenhum orçamento cadastrado para este mês. Escolha uma categoria e salve o primeiro limite acima.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
