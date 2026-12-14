import { revalidatePath } from "next/cache";
import { requireCurrentUserId } from "@/lib/auth/current-user";
import { createAccountService } from "@/lib/application/accounts/account-service";
import { accountTypeLabel } from "@/lib/content/pt-BR/finance";
import { PageHeader } from "@/components/layout/page-header";
import { pageContent } from "@/lib/content/pt-BR/pages";
import { EmptyState } from "@/components/layout/empty-state";
import { prisma } from "@/lib/db/prisma";
import { emptyStateContent } from "@/lib/content/pt-BR/empty-states";
import { archiveAccountSchema, createAccountSchema, renameAccountSchema } from "@/lib/validators/account.schema";
import { AnalyticsService } from "@/lib/analytics/service";
import { AccountComparisonChart } from "@/components/charts/finance/account-comparison-chart";
import { BalanceEvolution } from "@/components/charts/finance/balance-evolution";
import { AccountItemCard } from "@/components/accounts/account-item-card";
import { CreateAccountForm } from "@/components/accounts/create-account-form";

export const dynamic = "force-dynamic";

const accountService = createAccountService();

async function createAccountAction(formData: FormData) {
  "use server";

  try {
    const userId = await requireCurrentUserId();
    const input = createAccountSchema.parse({
      name: formData.get("name"),
      type: formData.get("type"),
      currency: formData.get("currency"),
      initialBalance: formData.get("initialBalance"),
      visibility: formData.get("visibility") || undefined,
      householdId: formData.get("householdId") || undefined,
    });
    await accountService.create({ userId, ...input });
    revalidatePath("/accounts");
    return { success: true };
  } catch {
    return { success: false, error: "Dados inválidos. Revise os campos da conta." };
  }
}

async function renameAccountAction(formData: FormData) {
  "use server";

  try {
    const userId = await requireCurrentUserId();
    const input = renameAccountSchema.parse({ name: formData.get("name") });
    const updated = await accountService.rename({ userId, accountId: String(formData.get("accountId") || ""), ...input });
    revalidatePath("/accounts");
    return { success: true, updatedName: updated.name };
  } catch {
    return { success: false, error: "Não foi possível renomear a conta." };
  }
}

async function archiveAccountAction(formData: FormData) {
  "use server";

  try {
    const userId = await requireCurrentUserId();
    archiveAccountSchema.parse({ archived: formData.get("archived") === "true" });
    await accountService.archive({ userId, accountId: String(formData.get("accountId") || "") });
    revalidatePath("/accounts");
    return { success: true };
  } catch {
    return { success: false, error: "Não foi possível arquivar a conta." };
  }
}

export default async function AccountsPage() {
  const userId = await requireCurrentUserId();
  const [accounts, latestTransactions, userHouseholds] = await Promise.all([
    accountService.list(userId),
    prisma.transaction.findMany({ where: { userId, deletedAt: null }, orderBy: { date: "desc" }, select: { accountId: true, date: true } }),
    prisma.householdMember.findMany({ where: { userId }, include: { household: true } }),
  ]);
  const latestByAccount = new Map<string, Date>();
  for (const transaction of latestTransactions) if (!latestByAccount.has(transaction.accountId)) latestByAccount.set(transaction.accountId, transaction.date);
  const activeAccounts = accounts.filter((account) => account.isActive && !account.deletedAt);
  const archivedAccounts = accounts.filter((account) => !account.isActive || account.deletedAt);
  const now = new Date();
  const startDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const endDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 23, 59, 59, 999));
  const accountAnalytics = await new AnalyticsService(prisma).getAccountsAnalytics({
    userId,
    accountIds: activeAccounts.map((account) => account.id),
    startDate: startDate.toISOString(),
    endDate: endDate.toISOString(),
    granularity: "daily",
  });
  const analyticsByAccount = new Map(accountAnalytics.accounts.map((account) => [account.accountId, account]));

  const serializedHouseholds = userHouseholds.map((uh) => ({
    householdId: uh.householdId,
    household: { name: uh.household.name },
  }));

  return (
    <div className="grid gap-6">
      <PageHeader content={pageContent.accounts} />

      <CreateAccountForm userHouseholds={serializedHouseholds} onCreateAction={createAccountAction} />

      <section className="grid gap-3" aria-labelledby="active-accounts-heading">
        <h2 className="text-xl font-bold text-neutral-900" id="active-accounts-heading">Contas ativas</h2>
        <p className="text-sm text-neutral-500">Comparação no mesmo período: os saldos atuais e variações abaixo usam as movimentações de cada conta; transferências não são receita nem gasto real.</p>
        {activeAccounts.length === 0 && <EmptyState {...emptyStateContent.accounts} />}
        {activeAccounts.map((account) => {
          const analytics = analyticsByAccount.get(account.id);
          const closingBalance = analytics?.closingBalance ?? Number(account.currentBalance);
          const openingBalance = analytics?.openingBalance ?? closingBalance;
          const serializedAccount = {
            id: account.id,
            name: account.name,
            type: account.type,
            currency: account.currency,
            isActive: account.isActive,
            visibility: account.visibility,
            household: account.household ? { name: account.household.name } : null,
            currentBalance: Number(account.currentBalance),
          };
          return (
            <AccountItemCard
              key={account.id}
              account={serializedAccount}
              closingBalance={closingBalance}
              openingBalance={openingBalance}
              lastActivityDate={latestByAccount.get(account.id)}
              onRenameAction={renameAccountAction}
              onArchiveAction={archiveAccountAction}
            />
          );
        })}
      </section>

      {activeAccounts.length > 0 && (
        <section className="grid gap-6" aria-label="Análise consolidada das contas">
          <AccountComparisonChart accounts={accountAnalytics.accounts} />
          <BalanceEvolution
            openingBalance={accountAnalytics.consolidated.openingBalance}
            closingBalance={accountAnalytics.consolidated.closingBalance}
            points={accountAnalytics.consolidated.balanceSeries}
          />
        </section>
      )}

      <section className="grid gap-3" aria-labelledby="archived-accounts-heading">
        <h2 className="text-xl font-bold text-neutral-900" id="archived-accounts-heading">Contas arquivadas</h2>
        {archivedAccounts.length === 0 && <p className="text-sm text-neutral-500">Nenhuma conta arquivada.</p>}
        {archivedAccounts.map((account) => <div className="rounded-lg border border-neutral-200 bg-white p-4 text-sm text-neutral-600" key={account.id}>{account.name} · {accountTypeLabel(account.type)} · {account.currency}</div>)}
      </section>
    </div>
  );
}
