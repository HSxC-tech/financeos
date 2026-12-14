import { revalidatePath } from "next/cache";
import { requireCurrentUserId } from "@/lib/auth/current-user";
import { PageHeader } from "@/components/layout/page-header";
import { pageContent } from "@/lib/content/pt-BR/pages";
import { createDebtService, DebtServiceError } from "@/lib/application/debts/debt-service";
import { EmptyState } from "@/components/layout/empty-state";
import { StatusPill } from "@/components/elements/primitives";
import { formatBRL } from "@/lib/finance/money";
import { CreateDebtForm } from "@/components/debts/create-debt-form";
import { DebtMethod } from "@prisma/client";

export const dynamic = "force-dynamic";

const debtService = createDebtService();

async function createDebtAction(formData: FormData) {
  "use server";
  try {
    const userId = await requireCurrentUserId();
    const name = String(formData.get("name") || "").trim();
    const creditor = String(formData.get("creditor") || "").trim();
    const principalAmount = Number(formData.get("principalAmount"));
    const startDate = new Date(String(formData.get("startDate")));
    const method = (String(formData.get("method") || DebtMethod.PRICE)) as DebtMethod;
    const rateStr = String(formData.get("monthlyInterestRate") || "").trim();
    const monthlyInterestRate = rateStr ? Number(rateStr) / 100 : undefined;

    await debtService.createDebtAccount({
      actorUserId: userId,
      name,
      creditor,
      principalAmount,
      startDate,
      method,
      monthlyInterestRate,
    });

    revalidatePath("/debts");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    if (error instanceof DebtServiceError) {
      return { success: false, error: error.message };
    }
    return { success: false, error: "Não foi possível cadastrar a dívida." };
  }
}

const debtStatusLabels: Record<string, { label: string; tone: "positive" | "warning" | "neutral" }> = {
  ACTIVE: { label: "Ativa", tone: "warning" },
  PAID: { label: "Quitada", tone: "positive" },
  CANCELLED: { label: "Cancelada", tone: "neutral" },
};

export default async function DebtsPage() {
  const userId = await requireCurrentUserId();
  const debts = await debtService.listDebts(userId);

  return (
    <div className="grid gap-6">
      <PageHeader content={pageContent.debts} />
      <CreateDebtForm onCreateAction={createDebtAction} />

      <section className="grid gap-3" aria-labelledby="debts-heading">
        <h2 className="text-xl font-black" id="debts-heading">Dívidas e financiamentos ativos</h2>
        {debts.length === 0 ? (
          <EmptyState
            title="Nenhuma dívida cadastrada"
            description="Cadastre seus contratos, financiamentos e empréstimos para acompanhar amortizações e encargos."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {debts.map((debt) => {
              const statusInfo = debtStatusLabels[debt.status] || { label: debt.status, tone: "neutral" as const };
              return (
                <article key={debt.id} className="card flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-slate-900">{debt.name}</h3>
                    <p className="text-xs text-slate-500">Credor: {debt.creditor}</p>
                    <p className="text-xs text-slate-500">Saldo devedor: {formatBRL(Number(debt.currentPrincipal))}</p>
                  </div>
                  <StatusPill tone={statusInfo.tone}>{statusInfo.label}</StatusPill>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
