import { revalidatePath } from "next/cache";
import { PageHeader } from "@/components/layout/page-header";
import { requireCurrentUserId } from "@/lib/auth/current-user";
import { createGoalService } from "@/lib/application/goals/goal-service";
import { pageContent } from "@/lib/content/pt-BR/pages";
import { EmptyState } from "@/components/layout/empty-state";
import { prisma } from "@/lib/db/prisma";
import { resolveAccountScope } from "@/lib/finance/account-scope";
import { AccountScopeSelector } from "@/components/accounts/account-scope-selector";
import { GoalItemCard } from "@/components/goals/goal-item-card";
import { CreateGoalForm } from "@/components/goals/create-goal-form";

export const dynamic = "force-dynamic";

const goals = createGoalService();

async function createGoalAction(formData: FormData) {
  "use server";
  try {
    const userId = await requireCurrentUserId();
    const targetDate = String(formData.get("targetDate") || "");
    await goals.create({
      userId,
      name: String(formData.get("name") || ""),
      targetAmount: Number(formData.get("targetAmount")),
      targetDate: targetDate ? new Date(`${targetDate}T12:00:00.000Z`) : null,
    });
    revalidatePath("/goals");
    return { success: true };
  } catch {
    return { success: false, error: "Não foi possível criar a meta." };
  }
}

async function contributeAction(formData: FormData) {
  "use server";
  try {
    const userId = await requireCurrentUserId();
    const goalId = String(formData.get("goalId") || "");
    const amount = Number(formData.get("amount"));
    await goals.contribute({
      userId,
      goalId,
      accountId: String(formData.get("accountId") || "") || null,
      amount,
      date: new Date(String(formData.get("date"))),
    });
    revalidatePath("/goals");
    return { success: true };
  } catch {
    return { success: false, error: "Não foi possível adicionar o aporte." };
  }
}

export default async function GoalsPage({ searchParams }: { searchParams: Promise<{ accounts?: string }> }) {
  const userId = await requireCurrentUserId();
  const query = await searchParams;
  const accountIds = await resolveAccountScope(prisma, { userId, accountIds: query.accounts?.split(",").filter(Boolean) });
  const [rows, accounts] = await Promise.all([
    goals.list(userId, accountIds),
    prisma.account.findMany({ where: { userId, isActive: true, deletedAt: null }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const today = new Date().toISOString().slice(0, 10);

  const serializedGoals = rows.map((goal) => ({
    id: goal.id,
    name: goal.name,
    targetAmount: Number(goal.targetAmount),
    targetDate: goal.targetDate,
    progress: {
      displayedAmount: Number(goal.progress.displayedAmount),
      currentAmount: Number(goal.progress.currentAmount),
      progress: Number(goal.progress.progress),
      percentage: Number(goal.progress.progress),
    },
  }));

  return (
    <div className="grid gap-6">
      <PageHeader content={pageContent.goals} action={<AccountScopeSelector accounts={accounts} selectedIds={accountIds} />} />
      <CreateGoalForm onCreateAction={createGoalAction} />
      <section className="grid gap-3">
        {serializedGoals.length ? (
          serializedGoals.map((goal) => (
            <GoalItemCard
              key={goal.id}
              goal={goal}
              accounts={accounts}
              today={today}
              onContributeAction={contributeAction}
            />
          ))
        ) : (
          <EmptyState
            title="Crie sua primeira meta"
            description="Defina um objetivo, valor-alvo e, se quiser, um prazo para começar a acompanhar seus aportes."
          />
        )}
      </section>
    </div>
  );
}
